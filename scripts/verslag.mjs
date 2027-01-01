// Legt vast wat er is gecontroleerd, zie "Controle voor elke levering" in de README:
//   npm run verslag -- muziek --schermen "…" --koppeling "…" --nagekeken "…" --niet "…" [--bestand "…"]
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { codeOf, pick, reportOf, root, run, stop } from './gedeeld.mjs'

const names = ['schermen', 'koppeling', 'nagekeken', 'niet', 'bestand']
const { values, positionals } = parseArgs({ allowPositionals: true, options: Object.fromEntries(names.map((n) => [n, { type: 'string' }])) })
const apps = pick(positionals)
const empty = names.filter((n) => n !== 'bestand' && !values[n]?.trim())
if (empty.length) stop(`Vul ook in: ${empty.map((n) => `--${n}`).join(', ')}. Wat elk betekent staat in de README.`)
if (execFileSync('git', ['status', '--porcelain', '--', 'apps', 'packages', 'package-lock.json'], { cwd: root, encoding: 'utf8' }).trim())
  stop('Er staan wijzigingen open. Zet ze eerst in git: het verslag geldt voor precies die code.')

run('npm', ['run', 'check'])
run('npm', ['test'])
for (const app of apps) {
  mkdirSync(dirname(reportOf(app)), { recursive: true })
  writeFileSync(reportOf(app), `${JSON.stringify({ datum: new Date().toISOString().slice(0, 16), code: codeOf(app), ...values }, null, 1)}\n`)
}
console.log('Verslag bewaard. Zet de map proefverslagen mee in git.')
