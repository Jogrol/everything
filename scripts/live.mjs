// Opent de proefversie op een gekoppelde telefoon, met de code van deze computer: npm run live -- muziek
// Met --opnieuw wordt het bestand er nog eens op gezet. Bij meer toestellen: zet ANDROID_SERIAL.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { dirOf, pick, require, root, run, stop } from './gedeeld.mjs'

process.env.PROEF = '1'
const args = process.argv.slice(2)
const [app, more] = pick(args.filter((a) => a !== '--opnieuw'))
if (more) stop('Kies één app tegelijk.')

const sdk = process.env.ANDROID_HOME
const adb = sdk && existsSync(join(sdk, 'platform-tools/adb')) ? join(sdk, 'platform-tools/adb') : 'adb'
const ask = (...a) => execFileSync(adb, a, { encoding: 'utf8' })
const phones = ask('devices').split('\n').slice(1).filter((line) => line.endsWith('\tdevice'))
if (!phones.length) stop('Geen telefoon gevonden. Zet Draadloze foutopsporing aan en zorg dat telefoon en computer op dezelfde wifi zitten.')
if (phones.length > 1 && !process.env.ANDROID_SERIAL) stop(`Meer dan één toestel. Zet ANDROID_SERIAL op een van deze:\n${phones.join('\n')}`)

const { package: name } = require(join(dirOf(app), 'app.config.js')).android
const installed = ask('shell', 'pm', 'list', 'packages', name).split(/\s+/).includes(`package:${name}`)
if (!installed || args.includes('--opnieuw')) {
  const file = join(root, 'installatie', `${app}-proef.apk`)
  if (!existsSync(file)) stop(`Zet eerst ${app}-proef.apk in de map installatie. Je maakt het met: npm run bouw -- --proef ${app}`)
  run(adb, ['install', '-r', file])
}
// De telefoon haalt de code op bij zichzelf, en adb stuurt dat door naar deze computer
run(adb, ['reverse', 'tcp:8081', 'tcp:8081'])
run(adb, ['shell', 'am', 'force-stop', name])
setTimeout(() => execFileSync(adb, ['shell', 'monkey', '-p', name, '-c', 'android.intent.category.LAUNCHER', '1'], { stdio: 'ignore' }), 8000)
spawn('npx', ['expo', 'start', '--localhost', '--port', '8081'], { cwd: dirOf(app), env: process.env, stdio: 'inherit' }).on('exit', (code) => process.exit(code ?? 0))
