/**
 * dsh-git-manager — Client half (web).
 *
 * A VS "Git Changes"-style right-Sidebar page. Files render in a collapsible
 * directory tree; each file row has a right-click context menu — open in the
 * document preview, stage/unstage, view file history, diff against HEAD — plus
 * a quick stage/unstage hover button. The header carries the branch picker,
 * fetch/pull/push/sync/refresh toolbar and ahead/behind badges; the commit box
 * has a split button (commit / commit all / amend) with push-after; stashes
 * list below; an info bar reports fetch/pull results.
 */
window.__ModuleLoader__.load({
  id: '@303732276/dsh-git-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'gitManager'
    const TAB_ID = '@303732276/dsh-git-manager'
    const TAB_KIND = 'git-manager'

    const DICTS = {
      zh: {
        'tab.title': 'Git 更改',
        'guide.description': '分支切换、暂存、提交、推送、拉取与储藏',
        'panel.fetch': '拉取远程更新（fetch）',
        'panel.refresh': '刷新',
        'panel.pull': '拉取',
        'panel.push': '推送',
        'panel.sync': '同步（拉取并推送）',
        'panel.clean': '没有要拉取的更改。',
        'panel.fetched': '仓库已更新。没有要拉取的更改。',
        'panel.committed': '提交完成。',
        'panel.pulled': '拉取完成。',
        'panel.pushed': '推送完成。',
        'panel.staged': '暂存更改',
        'panel.changes': '更改',
        'panel.stashes': '储藏',
        'panel.stash': '储藏全部更改',
        'panel.noStashes': '没有储藏。',
        'panel.stashApply': '应用',
        'panel.stashDrop': '丢弃',
        'panel.message': '输入消息…<必需>',
        'panel.commit': '提交',
        'panel.commitAll': '全部提交',
        'panel.amend': '修改上次提交',
        'panel.commitPush': '提交并推送',
        'panel.commitAllPush': '全部提交并推送',
        'panel.pushAfter': '推送',
        'panel.ai': 'AI 生成提交信息',
        'panel.aiBusy': 'AI 正在分析变更…',
        'panel.aiFailed': 'AI 生成失败',
        'panel.ahead': '↑{0}',
        'panel.behind': '↓{0}',
        'panel.history': '最近提交',
        'panel.branches': '切换分支',
        'menu.open': '打开(O)',
        'menu.stage': '暂存(S)',
        'menu.unstage': '取消暂存(S)',
        'menu.history': '查看历史记录(H)',
        'menu.diff': '与未修改的版本比较(C)',
        'menu.discard': '放弃更改(D)',
        'menu.ignore': '忽略(I)',
        'menu.copyPath': '复制路径(P)',
        'copied': '已复制到剪贴板。',
        'confirm.ignore': '把 {0} 加入 .gitignore？',
        'diff.stagedNote': '与 HEAD 的差异（已暂存）',
        'diff.workNote': '与 HEAD 的差异（未暂存）',
        'diff.empty': '无差异。',
        'history.file': '文件历史',
        'state.working': '正在执行…',
        'confirm.discard': '确定放弃对 {0} 的更改？此操作不可撤销。',
        'confirm.drop': '确定丢弃储藏 {0}？此操作不可撤销。',
      },
      en: {
        'tab.title': 'Git changes',
        'guide.description': 'Branch switch, stage, commit, push, pull and stashes',
        'panel.fetch': 'Fetch remote updates',
        'panel.refresh': 'Refresh',
        'panel.pull': 'Pull',
        'panel.push': 'Push',
        'panel.sync': 'Sync (pull then push)',
        'panel.clean': 'No changes — working tree clean',
        'panel.fetched': 'Repository updated. Nothing to pull.',
        'panel.pulled': 'Pull complete.',
        'panel.committed': 'Commit complete.',
        'panel.pushed': 'Push complete.',
        'panel.staged': 'Staged changes',
        'panel.changes': 'Changes',
        'panel.stashes': 'Stashes',
        'panel.stash': 'Stash all changes',
        'panel.noStashes': 'No stashes.',
        'panel.stashApply': 'Apply',
        'panel.stashDrop': 'Drop',
        'panel.message': 'Commit message…',
        'panel.commit': 'Commit',
        'panel.commitAll': 'Commit all',
        'panel.amend': 'Amend last commit',
        'panel.commitPush': 'Commit and push',
        'panel.commitAllPush': 'Commit all and push',
        'panel.pushAfter': 'Push',
        'panel.ai': 'Generate commit message with AI',
        'panel.aiBusy': 'AI is analyzing changes…',
        'panel.aiFailed': 'AI generation failed',
        'panel.ahead': '↑{0}',
        'panel.behind': '↓{0}',
        'panel.history': 'Recent commits',
        'panel.branches': 'Switch branch',
        'menu.open': 'Open (O)',
        'menu.stage': 'Stage (S)',
        'menu.unstage': 'Unstage (S)',
        'menu.history': 'View history (H)',
        'menu.diff': 'Compare with unmodified (C)',
        'menu.discard': 'Discard changes (D)',
        'menu.ignore': 'Ignore (I)',
        'menu.copyPath': 'Copy path (P)',
        'copied': 'Copied to clipboard.',
        'confirm.ignore': 'Add {0} to .gitignore?',
        'diff.stagedNote': 'Diff against HEAD (staged)',
        'diff.workNote': 'Diff against HEAD (unstaged)',
        'diff.empty': 'No differences.',
        'history.file': 'File history',
        'state.working': 'Working…',
        'confirm.discard': 'Discard changes to {0}? This cannot be undone.',
        'confirm.drop': 'Drop stash {0}? This cannot be undone.',
      },
    }

    async function api(path, init) {
      const response = await fetch(path, { headers: { 'content-type': 'application/json' }, ...init })
      return response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }))
    }

    const STATE_COLOR = {
      M: 'var(--dsw-alias-state-warn-primary, #ca5010)',
      U: 'var(--dsw-alias-state-success-primary, #107c10)',
      A: 'var(--dsw-alias-state-success-primary, #107c10)',
      D: 'var(--dsw-alias-state-error-primary, #c42b1c)',
      C: 'var(--dsw-alias-state-error-primary, #c42b1c)',
    }

    /** Build a directory tree: [{dir, name, children}|{file}] from flat paths. */
    function buildTree(files) {
      const root = { dir: '', name: '', children: new Map() }
      for (const file of files) {
        // Untracked directories arrive as "dir/" — keep the slash in the leaf label.
        const parts = file.path.replace(/\\/g, '/').replace(/\/+$/, '/').split('/')
        const leafName = parts[parts.length - 1] || `${parts[parts.length - 2] ?? ''}/`
        let node = root
        for (let i = 0; i < parts.length - 1; i += 1) {
          const key = parts.slice(0, i + 1).join('/')
          if (!node.children.has(key)) node.children.set(key, { dir: key, name: parts[i], children: new Map() })
          node = node.children.get(key)
        }
        node.children.set(file.path, { file, name: leafName })
      }
      const toList = (node) => [...node.children.values()].map((child) => child.children
        ? { ...child, children: toList(child) }
        : child)
      return toList(root)
    }

    function GitPanel(props) {
      const { t, sessionId } = props
      const [state, setState] = React.useState(null)
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [message, setMessage] = React.useState('')
      const [menuOpen, setMenuOpen] = React.useState(false)
      const [commitMenu, setCommitMenu] = React.useState(false)
      const [branchMenu, setBranchMenu] = React.useState(false)
      const [branches, setBranches] = React.useState([])
      const [historyOpen, setHistoryOpen] = React.useState(false)
      const [sectionsOpen, setSectionsOpen] = React.useState({ staged: true, changes: true, stashes: false })
      const [stashes, setStashes] = React.useState([])
      const [pushAfter, setPushAfter] = React.useState(false)
      const [aiBusy, setAiBusy] = React.useState(false)
      const [hover, setHover] = React.useState('')
      const [expanded, setExpanded] = React.useState({})
      const [viewer, setViewer] = React.useState(null) // { path, phase, kind: 'diff'|'history', text }
      const [menu, setMenu] = React.useState(null) // { x, y, file, group }

      React.useEffect(() => {
        if (!menuOpen && !branchMenu && !commitMenu && !menu) return undefined
        const close = () => { setMenuOpen(false); setBranchMenu(false); setCommitMenu(false); setMenu(null) }
        window.addEventListener('click', close)
        window.addEventListener('resize', close)
        return () => { window.removeEventListener('click', close); window.removeEventListener('resize', close) }
      }, [menuOpen, branchMenu, commitMenu, menu])

      const refresh = React.useCallback(async () => {
        setBusy(true)
        const [data, br, st] = await Promise.all([
          api('/api/git-manager/overview'),
          api('/api/git-manager/branches'),
          api('/api/git-manager/stashes'),
        ])
        setBusy(false)
        if (data.ok) { setState(data); setError('') } else setError(data.error || data.output || 'git failed')
        if (br.ok) setBranches(br.branches ?? [])
        if (st.ok) setStashes(st.stashes ?? [])
      }, [])

      React.useEffect(() => { void refresh() }, [refresh])

      const act = React.useCallback(async (action, extra) => {
        setBusy(true)
        const data = await api('/api/git-manager/action', { method: 'POST', body: JSON.stringify({ action, ...extra }) })
        setBusy(false)
        if (!data.ok) { setError(data.output || data.error || 'git failed'); setNotice('') } else setError('')
        await refresh()
        return data.ok
      }, [refresh])

      const files = state?.files ?? []
      const stagedFiles = files.filter((f) => f.phase === 'staged')
      const changesFiles = files.filter((f) => f.phase === 'changes')
      const stagedTree = React.useMemo(() => buildTree(stagedFiles), [files])
      const changesTree = React.useMemo(() => buildTree(changesFiles), [files])

      // ── file actions ──
      const openFile = (file) => {
        if (!sessionId) return
        props.actions?.openResource?.(`dsh-resource://file/session/${sessionId}/${file.path}`)
      }
      const showDiff = async (file) => {
        setBusy(true)
        const data = await api(`/api/git-manager/diff?path=${encodeURIComponent(file.path)}&cached=${file.phase === 'staged' ? '1' : '0'}`)
        setBusy(false)
        setViewer({ path: file.path, phase: file.phase, kind: 'diff', text: data.ok ? data.text : data.error })
      }
      const showHistory = async (file) => {
        setBusy(true)
        const data = await api(`/api/git-manager/filelog?path=${encodeURIComponent(file.path)}`)
        setBusy(false)
        setViewer({ path: file.path, phase: file.phase, kind: 'history', log: data.ok ? data.log : [] })
      }
      const openMenu = (event, group, target) => {
        event.preventDefault()
        event.stopPropagation()
        setMenu({ x: event.clientX, y: event.clientY, group, target })
      }

      /** Every file under a tree node, for directory-level operations. */
      const collectFiles = (node, into = []) => {
        for (const child of node.children ?? []) {
          if (child.children) collectFiles(child, into)
          else into.push(child.file)
        }
        return into
      }

      const menuItem = (label, run) => h('button', {
        key: label,
        onClick: (event) => { event.stopPropagation(); setMenu(null); run() },
        style: {
          display: 'block', width: '100%', border: 'none', textAlign: 'left', background: 'transparent',
          color: 'inherit', cursor: 'pointer', padding: '5px 12px', borderRadius: 5, fontSize: 12.5, whiteSpace: 'nowrap',
        },
        onMouseEnter: (e) => { e.currentTarget.style.background = 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.15))' },
        onMouseLeave: (e) => { e.currentTarget.style.background = 'transparent' },
      }, label)

      const menuStyle = {
        position: 'fixed', zIndex: 1000, minWidth: 210, padding: 4,
        background: 'var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1, #fff))',
        border: '1px solid var(--dsw-alias-border-l2, #ccc)', borderRadius: 8,
        boxShadow: '0 4px 16px rgba(0,0,0,.25)',
      }

      // ── inline diff / history viewer ──
      const renderViewer = () => {
        if (!viewer) return null
        const note = viewer.kind === 'diff'
          ? (viewer.phase === 'staged' ? t('diff.stagedNote') : t('diff.workNote'))
          : t('history.file')
        return h('div', { style: { margin: '2px 0 8px', border: '1px solid var(--dsw-alias-border-l1, #ccc)', borderRadius: 6, overflow: 'hidden' } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', background: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.1))', fontSize: 11.5 } },
            h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `${note} — ${viewer.path}`),
            h('button', { style: { ...iconBtn, marginLeft: 'auto' }, onClick: () => setViewer(null), title: '×' }, '×'),
          ),
          viewer.kind === 'diff'
            ? h('pre', {
                style: {
                  margin: 0, padding: '6px 8px', overflow: 'auto', maxHeight: 260, fontSize: 11.5, userSelect: 'text',
                  fontFamily: 'var(--dsw-alias-font-mono, monospace)',
                },
              }, viewer.text?.length ? viewer.text.split(/\r?\n/).map((line, index) => h('div', {
                key: index,
                style: { color: line.startsWith('+') ? 'var(--dsw-alias-state-success-primary, #107c10)' : line.startsWith('-') ? 'var(--dsw-alias-state-error-primary, #c42b1c)' : 'inherit' },
              }, line.length ? line : ' ')) : t('diff.empty'))
            : (viewer.log?.length
              ? viewer.log.map((entry) => h('div', { key: entry.hash, style: { display: 'flex', gap: 8, padding: '3px 8px', alignItems: 'baseline', fontSize: 12 } },
                  h('code', { style: { fontFamily: 'var(--dsw-alias-font-mono, monospace)', opacity: 0.7, fontSize: 11 } }, entry.hash),
                  h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, entry.subject),
                  h('span', { style: { opacity: 0.5, fontSize: 11, flexShrink: 0 } }, `${entry.author} ${entry.date}`),
                ))
              : h('div', { style: { padding: '6px 8px', opacity: 0.6 } }, t('diff.empty'))),
        )
      }

      // ── tree nodes ──
      const renderNodes = (nodes, depth, group) => nodes.map((node) => {
        if (node.children) {
          const id = group + ':' + node.dir
          const open = expanded[id] !== false
          return h('div', { key: id },
            h('div', {
              onClick: () => setExpanded((prev) => ({ ...prev, [id]: !open })),
              onContextMenu: (event) => openMenu(event, group, {
                type: 'dir', files: collectFiles(node), label: node.name,
              }),
              style: {
                display: 'flex', alignItems: 'center', gap: 4, height: 22, cursor: 'pointer', borderRadius: 5,
                paddingLeft: depth * 14 + 2, fontSize: 12.5,
                color: 'var(--dsw-alias-label-secondary, inherit)',
                background: hover === id ? 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12))' : 'transparent',
              },
              onMouseEnter: () => setHover(id),
              onMouseLeave: () => setHover(''),
            },
            h('span', { style: { width: 12, textAlign: 'center', fontSize: 10, opacity: 0.7 } }, open ? '▾' : '▸'),
            h('span', null, node.name),
          ),
          open && renderNodes(node.children, depth + 1, group),
        )
        }
        const file = node.file
        const id = group + ':' + file.path
        return h(React.Fragment, { key: id },
          h('div', {
            style: {
              display: 'flex', alignItems: 'center', gap: 6, height: 24, padding: '0 4px', borderRadius: 5,
              paddingLeft: depth * 14 + 14,
              background: hover === id ? 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12))' : 'transparent',
              cursor: 'default',
            },
            onMouseEnter: () => setHover(id),
            onMouseLeave: () => setHover(''),
            onContextMenu: (event) => openMenu(event, group, { type: 'file', files: [file], label: node.name }),
            onDoubleClick: () => { if (file.kind !== 'untracked') void showDiff(file) },
            title: file.kind === 'untracked' ? `${file.path}` : `${file.path}（双击比较差异）`,
          },
          h('span', { style: { width: 13, textAlign: 'center', fontWeight: 700, fontSize: 11, color: STATE_COLOR[file.state] ?? 'inherit', flexShrink: 0 } }, file.state),
          h('span', { style: { fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, node.name),
          h('button', {
            style: { ...iconBtn, marginLeft: 'auto', visibility: hover === id ? 'visible' : 'hidden', flexShrink: 0 },
            title: group === 'staged' ? t('menu.unstage') : t('menu.stage'),
            onClick: () => void act(group === 'staged' ? 'unstage' : 'stage', { paths: [file.path] }),
          }, group === 'staged' ? '−' : '+'),
          ),
          viewer && viewer.path === file.path && viewer.phase === file.phase ? renderViewer() : null,
        )
      })

      const toggleSection = (key) => setSectionsOpen((prev) => ({ ...prev, [key]: !prev[key] }))

      const sectionHeader = (labelKey, count, sectionKey, actions) => h('div', {
        onClick: () => toggleSection(sectionKey),
        style: {
          display: 'flex', alignItems: 'center', gap: 6, margin: '10px 0 2px',
          cursor: 'pointer', borderRadius: 5, padding: '1px 4px',
          background: hover === 'sec:' + sectionKey ? 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12))' : 'transparent',
        },
        onMouseEnter: () => setHover('sec:' + sectionKey),
        onMouseLeave: () => setHover(''),
      },
      h('span', { style: { width: 12, textAlign: 'center', fontSize: 10, opacity: 0.7 } }, sectionsOpen[sectionKey] ? '▾' : '▸'),
      h('span', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dsw-alias-label-secondary, inherit)' } }, `${t(labelKey)}(${count})`),
      h('span', {
        style: { marginLeft: 'auto', display: 'flex', gap: 2 },
        onClick: (event) => event.stopPropagation(),
      }, actions),
      )

      const iconBtn = {
        border: 'none', background: 'transparent', cursor: 'pointer', color: 'inherit',
        width: 24, height: 24, lineHeight: '22px', borderRadius: 5, padding: 0, fontSize: 13, flexShrink: 0,
      }
      const toolBtn = { ...iconBtn, width: 26, fontSize: 14 }

      const currentBranch = state?.branch
      const badge = (n, key) => n > 0 && h('span', {
        style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary, inherit)', fontFamily: 'var(--dsw-alias-font-mono, monospace)' },
      }, t(key).replace('{0}', String(n)))

      const commitStyle = (enabled) => ({
        padding: '4px 16px', cursor: enabled ? 'pointer' : 'default',
        border: 'none', fontWeight: 600, fontSize: 12.5,
        color: enabled ? '#ffffff' : '#9a9a9a',
        background: enabled ? '#2563eb' : 'rgba(128,128,128,.22)',
        borderRadius: '6px 0 0 6px',
      })
      const commitCaretStyle = (enabled) => ({
        ...commitStyle(enabled),
        padding: '4px 8px', borderRadius: '0 6px 6px 0', fontSize: 11,
        borderLeft: '1px solid rgba(0,0,0,.25)', fontWeight: 400,
      })

      const aiGenerate = async () => {
        setAiBusy(true)
        const data = await api('/api/git-manager/ai-message', { method: 'POST', body: '{}' })
        setAiBusy(false)
        if (data.ok) setMessage(data.message)
        else setError(data.error || t('panel.aiFailed'))
      }

      const commitRun = async (mode) => {
        if (mode === 'amend') { if (await act('amend', { message: message || ' ' })) setMessage('') }
        else {
          const stageFirst = mode !== 'commit'
          if (stageFirst && !await act('stage', { paths: [...changesFiles.map((f) => f.path), ...stagedFiles.map((f) => f.path)] })) return
          if (!await act('commit', { message })) return
        }
        setNotice('')
        if (pushAfter) { if (await act('push')) setNotice(t('panel.pushed')) }
        else if (mode !== 'amend') setNotice(t('panel.committed'))
        else setNotice('')
      }

      const dirMenu = menu?.target?.type === 'dir'
      const menuTarget = menu?.target
      const menuFiles = menuTarget?.files ?? []
      const menuPaths = menuFiles.map((f) => f.path)

      return h('div', {
        style: {
          height: '100%', overflow: 'auto', padding: '8px 10px', boxSizing: 'border-box',
          color: 'var(--dsw-alias-label-primary, inherit)', fontSize: 12.5,
          display: 'flex', flexDirection: 'column', userSelect: 'none',
        },
        onClick: () => setHover(''),
      },

      // ── info / error bars ──
      error && h('div', {
        role: 'alert',
        style: {
          background: 'var(--dsw-alias-state-error-primary, #c42b1c)', color: '#fff',
          padding: '6px 28px 6px 10px', borderRadius: 6, whiteSpace: 'pre-wrap', marginBottom: 8,
          userSelect: 'text', position: 'relative',
        },
      }, error, h('button', { onClick: () => setError(''), style: { ...iconBtn, position: 'absolute', right: 2, top: 2, color: '#fff' } }, '×')),
      notice && h('div', {
        style: {
          background: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12))', padding: '6px 28px 6px 10px',
          borderRadius: 6, marginBottom: 8, position: 'relative',
        },
      }, notice, h('button', { onClick: () => setNotice(''), style: { ...iconBtn, position: 'absolute', right: 2, top: 2 } }, '×')),

      // ── branch bar + toolbar ──
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 2, position: 'relative' } },
        h('button', {
          onClick: (event) => { event.stopPropagation(); setBranchMenu((open) => !open) },
          style: { ...iconBtn, width: 'auto', padding: '2px 8px', gap: 6, display: 'flex', alignItems: 'center', fontSize: 12.5, fontWeight: 600 },
          title: t('panel.branches'),
        }, '⎇ ', currentBranch ?? '—', ' ▾'),
        h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 2 } },
          badge(state?.ahead, 'panel.ahead'),
          badge(state?.behind, 'panel.behind'),
          h('button', { style: toolBtn, title: t('panel.fetch'), onClick: async () => { if (await act('fetch')) setNotice(t('panel.fetched')) }, disabled: busy }, '⇣'),
          h('button', { style: toolBtn, title: t('panel.pull'), onClick: async () => { if (await act('pull')) setNotice(t('panel.pulled')) }, disabled: busy }, '↓'),
          h('button', { style: toolBtn, title: t('panel.push'), onClick: async () => { if (await act('push')) setNotice(t('panel.pushed')) }, disabled: busy }, '↑'),
          h('button', {
            style: toolBtn, title: t('panel.sync'), disabled: busy,
            onClick: async () => { if (await act('pull') && await act('push')) setNotice(`${t('panel.pulled')} ${t('panel.pushed')}`) },
          }, '↕'),
          h('button', { style: toolBtn, title: t('panel.refresh'), onClick: () => void refresh(), disabled: busy }, '⟳'),
        ),
        branchMenu && h('div', { style: { ...menuStyle, position: 'absolute', top: '100%', left: 0, minWidth: 240, maxHeight: 280, overflow: 'auto' } },
          branches.map((branch) => h('button', {
            key: branch.name,
            onClick: (event) => { event.stopPropagation(); setBranchMenu(false); if (!branch.current) void act('checkout', { branch: branch.name }) },
            style: {
              display: 'flex', alignItems: 'center', gap: 8, width: '100%', border: 'none', textAlign: 'left',
              background: branch.current ? 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.12))' : 'transparent',
              color: 'inherit', cursor: branch.current ? 'default' : 'pointer', padding: '4px 8px', borderRadius: 5, fontSize: 12.5,
            },
          },
          h('span', { style: { width: 14, opacity: branch.current ? 1 : 0 } }, '✓'),
          h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, branch.name),
          branch.ahead > 0 && h('span', { style: { fontSize: 11, opacity: 0.7 } }, t('panel.ahead').replace('{0}', String(branch.ahead))),
          branch.behind > 0 && h('span', { style: { fontSize: 11, opacity: 0.7 } }, t('panel.behind').replace('{0}', String(branch.behind))),
          )),
        ),
      ),

      // ── commit box ──
      h('textarea', {
        value: message,
        onChange: (event) => setMessage(event.target.value),
        placeholder: t('panel.message'),
        rows: 3,
        style: {
          margin: '8px 0 6px', padding: '6px 8px', borderRadius: 6, resize: 'vertical', minHeight: 56,
          border: '1px solid var(--dsw-alias-border-l1, #ccc)', background: 'var(--dsw-alias-bg-base, transparent)',
          color: 'inherit', font: 'inherit', userSelect: 'text',
        },
      }),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, position: 'relative' } },
        h('div', { style: { display: 'flex', alignItems: 'stretch', position: 'relative' } },
        h('button', {
          onClick: () => void commitRun(stagedFiles.length > 0 ? 'commit' : 'commitAll'),
          disabled: busy || !message.trim(),
          style: commitStyle(!(busy || !message.trim())),
        }, stagedFiles.length > 0 ? t('panel.commit') : t('panel.commitAll')),
        h('button', {
          onClick: (event) => { event.stopPropagation(); setCommitMenu((open) => !open) },
          disabled: busy || !message.trim(),
          style: commitCaretStyle(!(busy || !message.trim())),
        }, '▾'),
        commitMenu && h('div', { style: { ...menuStyle, position: 'absolute', top: '100%', left: 0, minWidth: 220, zIndex: 60 } },
          menuItem(t('panel.commit'), () => void commitRun('commit')),
          changesFiles.length > 0 && menuItem(t('panel.commitAll'), () => void commitRun('commitAll')),
          menuItem(t('panel.commitPush'), () => void commitRun('commit').then(() => act('push'))),
          changesFiles.length > 0 && menuItem(t('panel.commitAllPush'), () => void commitRun('commitAll').then(() => act('push'))),
          menuItem(t('panel.amend'), () => void commitRun('amend')),
        ),
        ),
        h('button', {
          onClick: () => void aiGenerate(),
          disabled: busy || aiBusy,
          title: t('panel.ai'),
          style: { ...iconBtn, width: 'auto', padding: '2px 10px', border: '1px solid var(--dsw-alias-border-l1, #ccc)', fontSize: 12.5 },
        }, aiBusy ? t('panel.aiBusy') : '✨'),
        h('label', {
          style: {
            display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto', fontSize: 12,
            color: 'var(--dsw-alias-label-secondary, inherit)', cursor: 'pointer',
          },
        },
          h('input', { type: 'checkbox', checked: pushAfter, onChange: (event) => setPushAfter(event.target.checked) }),
          t('panel.pushAfter'),
        ),
      ),

      busy && h('div', { style: { opacity: 0.6, padding: '2px 0' } }, t('state.working')),

      // ── staged changes ──
      stagedFiles.length > 0 && sectionHeader('panel.staged', stagedFiles.length, 'staged', [
        h('button', { style: iconBtn, title: t('menu.unstage'), onClick: () => void act('unstage', { paths: stagedFiles.map((f) => f.path) }) }, '−'),
      ]),
      stagedFiles.length > 0 && sectionsOpen.staged && h('div', { style: { paddingLeft: 12 } }, renderNodes(stagedTree, 0, 'staged')),

      // ── changes ──
      changesFiles.length > 0 && sectionHeader('panel.changes', changesFiles.length, 'changes', [
        h('button', { style: iconBtn, title: t('menu.stage'), onClick: () => void act('stage', { paths: changesFiles.map((f) => f.path) }) }, '+'),
      ]),
      changesFiles.length > 0 && sectionsOpen.changes && h('div', { style: { paddingLeft: 12 } }, renderNodes(changesTree, 0, 'changes')),
      state && files.length === 0 && h('div', { style: { opacity: 0.6, padding: '6px 2px' } }, t('panel.clean')),

      // ── stashes (always-present collapsible section, VS-style) ──
      sectionHeader('panel.stashes', stashes.length, 'stashes', [
        h('button', {
          style: iconBtn, title: t('panel.stash'), disabled: busy || files.length === 0,
          onClick: () => void act('stash', {}),
        }, '⚑'),
      ]),
      sectionsOpen.stashes && (stashes.length > 0
        ? h('div', { style: { paddingLeft: 12 } },
            stashes.map((stash) => h('div', {
              key: stash.ref,
              style: { display: 'flex', alignItems: 'center', gap: 6, padding: '2px 4px', borderRadius: 5 },
            },
            h('span', { style: { fontSize: 11.5, fontFamily: 'var(--dsw-alias-font-mono, monospace)', opacity: 0.7, flexShrink: 0 } }, stash.ref),
            h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 } }, `${stash.subject} ${stash.date}`),
            h('button', { style: iconBtn, title: t('panel.stashApply'), onClick: () => void act('stash-apply', { ref: stash.ref }) }, '✓'),
            h('button', {
              style: iconBtn, title: t('panel.stashDrop'),
              onClick: () => { if (window.confirm(t('confirm.drop').replace('{0}', stash.ref))) void act('stash-drop', { ref: stash.ref }) },
            }, '×'),
            )),
          )
        : h('div', { style: { opacity: 0.5, padding: '4px 14px', fontSize: 12 } }, t('panel.noStashes'))),

      // ── recent history ──
      state?.log?.length > 0 && h('div', { style: { marginTop: 12, borderTop: '1px solid var(--dsw-alias-border-l1, #eee)', paddingTop: 6 } },
        h('button', {
          onClick: () => setHistoryOpen((open) => !open),
          style: { ...iconBtn, width: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--dsw-alias-label-secondary, inherit)', padding: '2px 4px' },
        }, (historyOpen ? '▾ ' : '▸ ') + t('panel.history')),
        historyOpen && state.log.map((entry) => h('div', {
          key: entry.hash,
          style: { display: 'flex', gap: 8, padding: '2px 4px', alignItems: 'baseline', borderRadius: 5 },
        },
        h('code', { style: { fontFamily: 'var(--dsw-alias-font-mono, monospace)', opacity: 0.7, fontSize: 11.5 } }, entry.hash),
        h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, entry.subject),
        h('span', { style: { opacity: 0.5, fontSize: 11, flexShrink: 0 } }, `${entry.author} ${entry.date}`),
        )),
      ),

      // ── context menu (right click on a file row or a directory row) ──
      menu && h('div', {
        style: { ...menuStyle, left: Math.min(menu.x, (typeof window !== 'undefined' ? window.innerWidth : 800) - 230), top: Math.min(menu.y, (typeof window !== 'undefined' ? window.innerHeight : 600) - 260) },
        onClick: (event) => event.stopPropagation(),
      },
      !dirMenu && menuItem(t('menu.open'), () => openFile(menuFiles[0])),
      menuItem(menu.group === 'staged' ? t('menu.unstage') : t('menu.stage'), () => void act(menu.group === 'staged' ? 'unstage' : 'stage', { paths: menuPaths })),
      !dirMenu && menuItem(t('menu.history'), () => void showHistory(menuFiles[0])),
      !dirMenu && menuFiles[0]?.kind !== 'untracked' && menuItem(t('menu.diff'), () => void showDiff(menuFiles[0])),
      !dirMenu && menuItem(t('menu.copyPath'), () => {
        void navigator.clipboard?.writeText?.(menuPaths[0]).then(() => setNotice(t('copied'))).catch(() => {})
      }),
      menuFiles.every((f) => f.kind === 'untracked') && menuItem(t('menu.ignore'), () => {
        if (!window.confirm(t('confirm.ignore').replace('{0}', menuTarget.label))) return
        void act('ignore', { paths: menuPaths })
      }),
      menuItem(t('menu.discard'), () => {
        const label = dirMenu ? `${menuTarget.label}（${menuPaths.length} 个文件）` : menuFiles[0].path.split(/[\\/]/).pop()
        if (!window.confirm(t('confirm.discard').replace('{0}', label))) return
        const untracked = menuFiles.filter((f) => f.kind === 'untracked').map((f) => f.path)
        const tracked = menuFiles.filter((f) => f.kind !== 'untracked').map((f) => f.path)
        if (tracked.length > 0) void act('discard', { paths: tracked })
        if (untracked.length > 0) void act('discard-untracked', { paths: untracked })
      }),
      ),
      )
    }

    return {
      inject: ['slots', 'sidebarRightTabs', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'git-manager: dictionaries')
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          title: () => t('tab.title'),
          guide: [{
            id: 'git-manager',
            order: 10,
            title: () => t('tab.title'),
            description: () => t('guide.description'),
          }],
        }), 'git-manager: tab type')
        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
          locale: NS,
        }, GitPanel))
      },
    }
  },
})
