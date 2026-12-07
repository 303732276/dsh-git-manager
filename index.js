/**
 * @local/git-manager — Host half.
 *
 * Registers HTTP routes on the web GUI's web server (modelled on VS "Git Changes"):
 * - GET  /api/git-manager/overview  — branch, ahead/behind, changed files, recent log
 * - GET  /api/git-manager/branches  — local branches with upstream tracking state
 * - POST /api/git-manager/action    — stage / unstage / commit / push / pull / fetch /
 *                                     checkout / discard / discard-untracked
 *
 * No tool, no session event — UI plumbing only. Git arguments come from a fixed
 * allowlist; paths travel as exec-file arguments, never through a shell. A request
 * whose Origin header names another authority than its Host header is refused.
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { appendFile } from 'node:fs/promises'

const run = promisify(execFile)

export const inject = ['webServer', 'llm']

const DEFAULT_LOG_COUNT = 15

/** Branch names accepted for checkout: repo-relative, no leading dash, no `..`. */
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/

/** Anchor a repo-root-relative pathspec so it resolves from the repository root, not cwd. */
const anchored = (path) => `:/${path.replace(/^\/+/, '')}`

/** One fixed-command allowlist entry: the git subcommand and its per-call argument builder. */
const ACTIONS = {
  stage: (paths) => ['add', '--', ...paths.map(anchored)],
  unstage: (paths) => ['restore', '--staged', '--', ...paths.map(anchored)],
  commit: (_paths, message) => ['commit', '-m', String(message ?? '')],
  push: () => ['push'],
  pull: () => ['pull', '--no-rebase'],
  fetch: () => ['fetch', '--prune'],
  checkout: (_paths, _message, extra) => ['checkout', String(extra?.branch ?? '')],
  discard: (paths) => ['checkout', '--', ...paths.map(anchored)],
  amend: (_paths, message) => {
    const text = String(message ?? '').trim()
    // Empty message keeps the existing one instead of replacing it with a blank.
    return text ? ['commit', '--amend', '-m', text] : ['commit', '--amend', '--no-edit']
  },
  stash: (_paths, message) => ['stash', 'push', '-m', String(message ?? 'WIP')],
  'stash-apply': (_paths, _message, extra) => ['stash', 'apply', String(extra?.ref ?? '')],
  'stash-drop': (_paths, _message, extra) => ['stash', 'drop', String(extra?.ref ?? '')],
  // Untracked directories need -d to recurse; bare files stay -f.
  'discard-untracked': (paths) => ['clean', paths.some((p) => p.endsWith('/')) ? '-fd' : '-f', '--', ...paths.map(anchored)],
}

const METHOD_ALLOW = new Set([...Object.keys(ACTIONS), 'ignore'])

/** `stash@{N}` refs accepted for stash operations. */
const STASH_RE = /^stash@\{\d+\}$/

function sameAuthority(request) {
  const origin = request.headers.origin
  if (!origin) return true // same-origin GET carries no Origin; local non-browser tools are the operator's own
  try {
    const originHost = new URL(origin).host
    const requestHost = request.headers.host ?? ''
    return originHost.length > 0 && originHost === requestHost
  } catch {
    return false
  }
}

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body)
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

async function git(repoPath, args, timeoutMs = 30000) {
  const options = { cwd: repoPath, timeout: timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }
  try {
    const { stdout } = await run('git', args, options)
    return { ok: true, output: stdout }
  } catch (error) {
    const cause = error
    return { ok: false, output: `${cause.stdout ?? ''}${cause.stderr ?? cause.message ?? 'git failed'}`.trim() }
  }
}

function parseStatus(output) {
  const lines = output.split(/\r?\n/).filter((line) => line.length > 0)
  const branchLine = lines.find((line) => line.startsWith('## ')) ?? ''
  const branch = branchLine.slice(3).split('...')[0].trim()
  const ahead = /ahead (\d+)/.exec(branchLine)?.[1]
  const behind = /behind (\d+)/.exec(branchLine)?.[1]
  const files = []
  for (const line of lines.filter((line) => !line.startsWith('## '))) {
    const x = line[0]
    const y = line[1]
    const path = line.slice(3)
    const letterOf = (code) => (code === 'D' ? 'D' : code === 'A' ? 'A' : code === 'U' ? 'C' : 'M')
    if (x === '?' || x === '!') {
      files.push({ state: 'U', path, kind: 'untracked', phase: 'changes' })
      continue
    }
    if (x !== ' ') files.push({ state: letterOf(x), path, kind: 'tracked', phase: 'staged' })
    if (y !== ' ') files.push({ state: y === '?' ? 'U' : letterOf(y), path, kind: y === '?' ? 'untracked' : 'tracked', phase: 'changes' })
  }
  return { branch, ahead: ahead ? Number(ahead) : 0, behind: behind ? Number(behind) : 0, files }
}

function parseLog(output) {
  return output
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => {
      const [hash, author, date, ...rest] = line.split('|')
      return { hash, author, date, subject: rest.join('|') }
    })
}

const AI_PROMPT = [
  'You are a release engineer. Write ONE git commit message for the changes below.',
  'Rules: answer with the message text only (no quotes, no code fences, no explanation);',
  'first line <= 50 characters summarizing the intent; if multiple unrelated areas changed,',
  'add a blank line then short bullet lines prefixed with "- ". Reply in the same language as the changes.',
  '',
  'Changed files:',
  '$STATUS',
  '',
  'Diff (truncated):',
  '$DIFF',
].join('\n')

/** Strip code fences and quotes a model may wrap the answer in. */
function cleanCommitMessage(text) {
  return text
    .replace(/```[a-z]*\r?\n?/gi, '')
    .replace(/```/g, '')
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim()
}

/** Generate a commit message from the working-tree diff, trying each configured provider. */
async function aiCommitMessage(ctx, config, repoPath) {
  const errors = []
  const providers = config?.aiProvider
    ? [config.aiProvider]
    : (() => {
        try {
          return ctx.llm.listProviders().map((entry) => entry?.id).filter((id) => typeof id === 'string')
        } catch {
          return []
        }
      })()
  if (providers.length === 0) return { ok: false, error: 'no LLM provider is configured in this profile' }
  for (const provider of providers) {
    const model = config?.aiModel || (provider.toLowerCase().includes('deepseek') ? 'deepseek-flash' : undefined)
    if (!model) {
      errors.push(`${provider}: no model id (set aiModel in config)`)
      continue
    }
    const result = await streamCommitMessage(ctx, { provider, model }, repoPath)
    if (result.ok) return { ...result, provider, model }
    // Credential/catalog problems on one route are worth retrying on the next; aborts are not.
    if (result.abort) return result
    errors.push(`${provider}/${model}: ${result.error}`)
  }
  return { ok: false, error: errors.join('; ') }
}

async function streamCommitMessage(ctx, chosen, repoPath) {
  const [status, diffStat, diff] = await Promise.all([
    git(repoPath, ['status', '--porcelain=v1', '--untracked-files=normal']),
    git(repoPath, ['diff', 'HEAD', '--stat=200']),
    git(repoPath, ['diff', 'HEAD']),
  ])
  if (!diffStat.ok || !diff.ok) return { ok: false, error: diff.output || diffStat.output || 'nothing to commit' }
  const prompt = AI_PROMPT
    .replace('$STATUS', status.output || '(none)')
    .replace('$DIFF', `${diffStat.output}\n\n${diff.output.slice(0, 40000)}`)
  let text = ''
  for await (const chunk of ctx.llm.stream({
    provider: chosen.provider,
    model: chosen.model,
    messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
  })) {
    if (chunk?.type === 'text-delta') text += chunk.text ?? ''
    if (chunk?.type === 'finish') {
      if (chunk.reason?.kind === 'error') {
        const failure = chunk.reason.failure ?? {}
        const retryable = ['MISSING_CREDENTIAL', 'INVALID_CREDENTIAL', 'AUTH', 'NO_ADAPTER'].includes(failure.code)
        return { ok: false, error: `${failure.code ?? 'llm error'}: ${failure.message ?? ''}`, abort: !retryable }
      }
      if (chunk.reason?.kind === 'aborted') return { ok: false, error: 'generation aborted', abort: true }
    }
  }
  const message = cleanCommitMessage(text)
  if (!message) return { ok: false, error: 'model returned an empty message' }
  return { ok: true, message, provider: chosen.provider, model: chosen.model }
}

function parseBranches(output) {
  return output
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => {
      const [name, head, track] = line.split('|')
      const ahead = /ahead (\d+)/.exec(track ?? '')?.[1]
      const behind = /behind (\d+)/.exec(track ?? '')?.[1]
      return { name, current: head === '*', ahead: ahead ? Number(ahead) : 0, behind: behind ? Number(behind) : 0 }
    })
}

export function apply(ctx, config) {
  const repoPath = String(config?.repoPath ?? '').trim() || process.cwd()
  const logCount = Math.max(1, Math.min(100, Math.round(config?.logCount ?? DEFAULT_LOG_COUNT)))

  /** Resolved once: the repository root, where .gitignore lives. */
  let toplevel
  const topLevelOf = async () => {
    if (toplevel) return toplevel
    const result = await git(repoPath, ['rev-parse', '--show-toplevel'])
    if (result.ok) toplevel = result.output.trim().replace(/\r?\n$/, '')
    return toplevel
  }

  /** Append repo-root-relative paths to the repository root's .gitignore. */
  const ignorePaths = async (paths) => {
    const root = await topLevelOf()
    if (!root) return { ok: false, output: 'cannot resolve repository root' }
    const existing = await git(root, ['check-ignore', ...paths.map(anchored)])
    const already = existing.ok ? new Set(existing.output.split(/\r?\n/)) : new Set()
    const fresh = paths.filter((path) => !already.has(path))
    if (fresh.length === 0) return { ok: true, output: '' }
    const lines = fresh.map((path) => `/${path.replace(/\\/g, '/')}`)
    await appendFile(`${root}/.gitignore`, `\n${lines.join('\n')}\n`, 'utf8')
    return { ok: true, output: '' }
  }

  const dispose = ctx.webServer.register({
    kind: 'prefix',
    path: '/api/git-manager',
    handler: async (req, res) => {
      if (!sameAuthority(req)) return json(res, 403, { ok: false, error: 'cross-origin request refused' })
      const url = new URL(req.url ?? '/', 'http://local')
      try {
        if (req.method === 'GET' && url.pathname === '/api/git-manager/overview') {
          const [status, log] = await Promise.all([
            git(repoPath, ['status', '--porcelain=v1', '-b', '--untracked-files=normal']),
            git(repoPath, ['log', `-n${logCount}`, '--date=short', '--pretty=format:%h|%an|%ad|%s']).catch(() => ({ ok: false, output: '' })),
          ])
          if (!status.ok) return json(res, 200, { ok: false, error: status.output || 'not a git repository' })
          return json(res, 200, {
            ok: true,
            repoPath,
            ...parseStatus(status.output),
            log: log.ok ? parseLog(log.output) : [],
          })
        }
        if (req.method === 'GET' && url.pathname === '/api/git-manager/branches') {
          const result = await git(repoPath, [
            'for-each-ref', 'refs/heads',
            '--format=%(refname:short)|%(HEAD)|%(upstream:track)',
          ])
          if (!result.ok) return json(res, 200, { ok: false, error: result.output })
          return json(res, 200, { ok: true, branches: parseBranches(result.output) })
        }
        if (req.method === 'GET' && url.pathname === '/api/git-manager/diff') {
          const path = url.searchParams.get('path') ?? ''
          if (!path || path.includes('..')) return json(res, 400, { ok: false, error: 'invalid path' })
          const cached = url.searchParams.get('cached') === '1'
          const result = await git(repoPath, ['diff', ...(cached ? ['--cached'] : []), '--', anchored(path)])
          return json(res, 200, { ok: result.ok, text: result.output })
        }
        if (req.method === 'GET' && url.pathname === '/api/git-manager/filelog') {
          const path = url.searchParams.get('path') ?? ''
          if (!path || path.includes('..')) return json(res, 400, { ok: false, error: 'invalid path' })
          const result = await git(repoPath, ['log', '-n10', '--date=short', '--pretty=format:%h|%an|%ad|%s', '--', anchored(path)])
          return json(res, 200, { ok: result.ok, log: result.ok ? parseLog(result.output) : [] })
        }
        if (req.method === 'GET' && url.pathname === '/api/git-manager/stashes') {
          const result = await git(repoPath, ['stash', 'list', '--date=short', '--format=%gd|%cd|%gs'])
          const stashes = result.ok
            ? result.output.split(/\r?\n/).filter((line) => line.length > 0).map((line) => {
                const [ref, date, ...rest] = line.split('|')
                return { ref, date, subject: rest.join('|') }
              })
            : []
          return json(res, 200, { ok: result.ok, stashes, error: result.ok ? undefined : result.output })
        }
        if (req.method === 'POST' && url.pathname === '/api/git-manager/ai-message') {
          const result = await aiCommitMessage(ctx, config, repoPath)
          return json(res, result.ok ? 200 : 500, result)
        }
        if (req.method === 'POST' && url.pathname === '/api/git-manager/action') {
          let body
          try {
            body = await readBody(req)
          } catch {
            return json(res, 400, { ok: false, error: 'invalid JSON body' })
          }
          const action = body?.action
          if (!METHOD_ALLOW.has(action)) return json(res, 400, { ok: false, error: `unknown action: ${String(action)}` })
          if (action === 'ignore') {
            const paths = Array.isArray(body.paths)
              ? body.paths.filter((p) => typeof p === 'string' && p.length > 0 && !p.includes('..'))
              : []
            if (paths.length === 0) return json(res, 400, { ok: false, error: 'ignore needs paths' })
            const result = await ignorePaths(paths)
            return json(res, result.ok ? 200 : 500, result)
          }
          if (action === 'commit' && !String(body.message ?? '').trim()) {
            return json(res, 400, { ok: false, error: 'commit message required' })
          }
          if (action === 'checkout') {
            const branch = String(body.branch ?? '')
            if (!BRANCH_RE.test(branch) || branch.includes('..')) {
              return json(res, 400, { ok: false, error: 'invalid branch name' })
            }
          }
          if (action === 'stash-apply' || action === 'stash-drop') {
            if (!STASH_RE.test(String(body.ref ?? ''))) {
              return json(res, 400, { ok: false, error: 'invalid stash ref' })
            }
          }
          const paths = Array.isArray(body.paths)
            ? body.paths.filter((p) => typeof p === 'string' && p.length > 0 && !p.includes('..'))
            : []
          const args = ACTIONS[action](paths, body.message, body)
          if (!args) return json(res, 400, { ok: false, error: 'action needs arguments' })
          const result = await git(repoPath, args, action === 'push' || action === 'pull' || action === 'fetch' ? 120000 : 30000)
          return json(res, result.ok ? 200 : 500, result)
        }
        return json(res, 404, { ok: false, error: 'unknown endpoint' })
      } catch (error) {
        return json(res, 500, { ok: false, error: String(error?.message ?? error) })
      }
    },
  })

  ctx.effect(() => dispose, 'git-manager: routes')
}
