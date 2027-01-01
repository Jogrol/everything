// Maakt ondertekende installatiebestanden: npm run bouw -- taken recepten   (of: alle)
// Alleen nodig als er iets diep in Android verandert. Anders: npm run stuur.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { configOf, dirOf, fingerprint, markOf, pick, readMark, root, run, stop } from './gedeeld.mjs'

const apps = pick(process.argv.slice(2))
const sdk = process.env.ANDROID_HOME ?? join(homedir(), 'android-sdk')
const keys = process.env.SLEUTELMAP ?? '/mnt/project-files/mini-apps/ondertekening'
const out = process.env.UITVOER ?? join(root, 'installatie')
const keystore = join(keys, 'mini-apps.jks')
if (!existsSync(keystore)) stop(`De sleutel staat niet in ${keys}. Zet de map in SLEUTELMAP; zonder dezelfde sleutel weigert Android de update.`)
if (!existsSync(join(sdk, 'build-tools'))) stop(`Geen Android SDK in ${sdk}. Zet de map in ANDROID_HOME.`)
const tools = join(sdk, 'build-tools', readdirSync(join(sdk, 'build-tools')).sort().at(-1))
mkdirSync(out, { recursive: true })

for (const app of apps) {
  const { name, version, android } = configOf(app)
  const last = readMark(app)
  if (last && last.versionCode >= android.versionCode)
    stop(`${app}: versionCode ${android.versionCode} is al gebouwd. Verhoog version en versionCode in app.config.js.`)
  if (last && last.version === version) stop(`${app}: geef ook version een nieuw nummer, anders krijgen oude installaties updates die niet passen.`)
  if (!existsSync(join(dirOf(app), '.env.local'))) console.warn(`Let op: ${app} heeft geen .env.local en draait dan met verzonnen gegevens.`)

  const native = join(dirOf(app), 'android')
  const env = { ...process.env, CI: '1', ANDROID_HOME: sdk }
  run('npx', ['expo', 'prebuild', '-p', 'android', '--no-install'], { cwd: dirOf(app), env })
  rmSync(join(native, 'app/build/generated/assets'), { recursive: true, force: true })
  run(
    './gradlew',
    ['--no-daemon', ':app:assembleRelease', '-PreactNativeArchitectures=arm64-v8a', '-Dorg.gradle.jvmargs=-Xmx5g -XX:MaxMetaspaceSize=1g'],
    { cwd: native, env },
  )

  const raw = join(native, 'app/build/outputs/apk/release/app-release.apk')
  const file = join(out, `${name.normalize('NFD').replace(/[^\w]/g, '')}-${android.versionCode}.apk`)
  const aligned = `${file}.tmp`
  execFileSync(join(tools, 'zipalign'), ['-f', '-P', '16', '4', raw, aligned])
  run(join(tools, 'apksigner'), ['sign', '--ks', keystore, '--ks-pass', `file:${join(keys, 'wachtwoord.txt')}`, '--v4-signing-enabled', 'false', '--out', file, aligned])
  rmSync(aligned)
  run(join(tools, 'apksigner'), ['verify', file])
  writeFileSync(markOf(app), `${JSON.stringify({ version, versionCode: android.versionCode, afdruk: fingerprint(app) }, null, 1)}\n`)
  console.log(`Klaar: ${file}`)
}
console.log('Zet installatie.json mee in git: daaraan ziet npm run stuur of een update past.')
