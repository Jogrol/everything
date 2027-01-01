// Stuurt een update naar je telefoon, zonder installeren: npm run stuur -- taken recepten "wat er anders is"   (of: alle)
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { allApps, configOf, dirOf, fingerprint, pick, readMark, require, run, stop } from './gedeeld.mjs'

const { KANAAL } = require('./packages/shared/app.js')
const args = process.argv.slice(2)
const test = args.includes('--proef')
const names = args.filter((a) => allApps.includes(a) || a === 'alle')
const message = args.filter((a) => !a.startsWith('--') && !names.includes(a)).join(' ')
const apps = pick(names)
if (!message) stop('Zet erachter wat er anders is, tussen aanhalingstekens.')

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()
if (!test && git('status', '--porcelain')) stop('Er staan wijzigingen open. Zet ze eerst in git, zodat terug te vinden is wat er op je telefoon staat.')

// Eerst alles nakijken, dan pas versturen: een halve ronde laat apps uit elkaar lopen.
for (const app of apps) {
  const { version, extra } = configOf(app)
  const installed = readMark(app)
  if (!extra?.eas) stop(`${app} heeft nog geen project in Expo. Maak er een met eas init en zet het nummer bij project in app.config.js.`)
  if (!installed) stop(`${app} is nog nooit gebouwd met updates erin. Maak eerst een installatiebestand met npm run bouw.`)
  if (installed.version !== version) stop(`${app}: versie ${version} is nog niet geïnstalleerd (wel ${installed.version}). Bouw eerst een installatiebestand.`)
  if (!existsSync(join(dirOf(app), '.env.local'))) stop(`${app} heeft geen .env.local. Dan zou je telefoon verzonnen gegevens krijgen.`)
  const now = fingerprint(app)
  const changed = [...new Set([...Object.keys(now), ...Object.keys(installed.afdruk)])].filter((k) => now[k] !== installed.afdruk[k])
  if (changed.length) stop(`${app} kan niet als update, want dit zit diep in Android:\n  ${changed.join('\n  ')}\nVerhoog version en versionCode en maak een installatiebestand.`)
}
run('npm', ['run', 'check'])
run('npm', ['test'])
if (test) {
  console.log('Proef: alles klopt, er is niets verstuurd.')
  process.exit()
}

for (const app of apps)
  run(
    'npx',
    ['--yes', 'eas-cli@latest', 'update', '--channel', KANAAL, '--platform', 'android', '--environment', 'preview', '--message', `${message} (${git('rev-parse', '--short', 'HEAD')})`, '--non-interactive'],
    { cwd: dirOf(app) },
  )
console.log('Verstuurd. De app haalt het op bij het openen en gebruikt het vanaf de volgende start.')
