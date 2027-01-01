import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = dirname(dirname(fileURLToPath(import.meta.url)))
export const allApps = readdirSync(join(root, 'apps')).filter((a) => existsSync(join(root, 'apps', a, 'app.config.js')))
export const dirOf = (app) => join(root, 'apps', app)
export const require = createRequire(join(root, 'package.json'))
export const configOf = (app) => require(join(dirOf(app), 'app.config.js'))

export function stop(text) {
  console.error(text)
  process.exit(1)
}

/** Namen van apps uit de opdracht, of allemaal met `alle`. */
export function pick(names) {
  if (names.includes('alle')) return allApps
  const wrong = names.find((n) => !allApps.includes(n))
  if (wrong || !names.length) stop(`${wrong ? `"${wrong}" ken ik niet. ` : ''}Kies uit: ${allApps.join(', ')} of alle.`)
  return names
}

export function run(cmd, args, options = {}) {
  const { status } = spawnSync(cmd, args, { stdio: 'inherit', cwd: root, ...options })
  if (status) stop(`Mislukt: ${cmd} ${args[0]}`)
}

/**
 * Vingerafdruk van alles wat diep in Android zit. Verandert die, dan is er een nieuw installatiebestand nodig
 * en mag een wijziging niet als update de deur uit. Versienummers tellen niet mee.
 */
export function fingerprint(app) {
  const out = execFileSync('npx', ['fingerprint', 'fingerprint:generate', '--platform', 'android'], {
    cwd: dirOf(app),
    encoding: 'utf8',
    maxBuffer: 1e9,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const { sources } = JSON.parse(out.slice(out.indexOf('{')))
  const marks = {}
  for (const s of sources) {
    const name = s.id ?? s.filePath
    if (!s.hash || name === 'packageJson:scripts' || name.endsWith('packages/shared/app.js')) continue
    marks[name] = s.hash
    if (name !== 'expoConfig') continue
    const { version, runtimeVersion, ...config } = JSON.parse(s.contents)
    if (config.android) delete config.android.versionCode
    marks[name] = createHash('sha1').update(JSON.stringify(config)).digest('hex')
  }
  return marks
}

/** Een app met namen in `.env.example` heeft die waarden nodig; zonder draait hij met verzonnen gegevens. */
export function missingEnv(app) {
  const read = (name) => (existsSync(join(dirOf(app), name)) ? readFileSync(join(dirOf(app), name), 'utf8') : '')
  return /^\w+=/m.test(read('.env.example')) && !/^\w+=\S/m.test(read('.env.local'))
}

export const markOf = (app) => join(dirOf(app), 'installatie.json')
export const readMark = (app) => (existsSync(markOf(app)) ? JSON.parse(readFileSync(markOf(app), 'utf8')) : null)

/** Kenmerk van de code van een app in git, met alles wat hij deelt. Alleen `installatie.json` telt niet mee: die schrijft het bouwen zelf. */
export function codeOf(app) {
  const files = execFileSync('git', ['ls-tree', '-r', 'HEAD', `apps/${app}`, 'packages', 'package-lock.json'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 })
  const kept = files.split('\n').filter((line) => line && !line.endsWith(`\tapps/${app}/installatie.json`))
  return createHash('sha1').update(kept.join('\n')).digest('hex')
}

export const reportOf = (app) => join(root, 'proefverslagen', `${app}.json`)

/** Waarom deze app de deur nog niet uit mag, of `null`. `file`: het gaat om een installatiebestand. */
export function unproven(app, file = false) {
  if (!existsSync(reportOf(app))) return `${app} heeft nog geen proefverslag. Zie README, "Controle voor elke levering".`
  const report = JSON.parse(readFileSync(reportOf(app), 'utf8'))
  if (report.code !== codeOf(app)) return `${app}: het proefverslag van ${report.datum} hoort bij andere code. Controleer opnieuw en maak een nieuw verslag.`
  if (file && !report.bestand) return `${app}: in het verslag staat niet hoe het installatiebestand is geprobeerd (--bestand).`
  return null
}
