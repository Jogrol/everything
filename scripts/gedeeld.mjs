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
