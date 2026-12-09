const fs = require('fs')
const b = 'E:/FangYiWork/TuErQi_FuNeng_Mes/Code/dsh-git-manager-release/'
const NEW = '@303732276/dsh-git-manager'
const p = JSON.parse(fs.readFileSync(b + 'package.json', 'utf8'))
p.name = NEW
p.version = '1.2.0'
fs.writeFileSync(b + 'package.json', JSON.stringify(p, null, 2) + '\n')
const c = fs.readFileSync(b + 'cordis.patch.yml', 'utf8')
fs.writeFileSync(b + 'cordis.patch.yml', c.split("'dsh-git-manager'").join("'" + NEW + "'").replace(/config:\n *repoPath:.*\n/, 'config: {}\n'))
const j = fs.readFileSync(b + 'client.js', 'utf8')
fs.writeFileSync(b + 'client.js', j.split("'dsh-git-manager'").join("'" + NEW + "'"))
console.log('renamed', p.name, p.version)
