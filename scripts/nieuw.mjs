// Zet een nieuwe app klaar met icoon, kleur, inlog, balk en updates:
//   npm run nieuw -- fietsen --naam Fietsen --kleur '#9CC3DC' --grond '#F4F8FA' --icoon klok
// Met --los voor een app zonder gegevens uit Thuis (geen inlog). Het icoon is een naam uit packages/shared/ui/icons.ts.
import { Resvg } from '@resvg/resvg-js'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { dirOf, root, stop } from './gedeeld.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { naam: { type: 'string' }, kleur: { type: 'string' }, grond: { type: 'string' }, icoon: { type: 'string' }, los: { type: 'boolean' } },
})
const [id] = positionals
const { naam, kleur, icoon, los } = values
if (!id || !naam || !kleur || !icoon) stop("Zo: npm run nieuw -- fietsen --naam Fietsen --kleur '#9CC3DC' --grond '#F4F8FA' --icoon klok")
if (!/^[a-z][a-z0-9]+$/.test(id)) stop('De korte naam mag alleen kleine letters en cijfers hebben.')
if (existsSync(dirOf(id))) stop(`apps/${id} bestaat al.`)
if (![kleur, values.grond ?? kleur].every((c) => /^#[0-9a-f]{6}$/i.test(c))) stop('Geef kleuren als #RRGGBB.')
const shared = join(root, 'packages/shared')
const edit = (file, from, to) => {
  const text = readFileSync(file, 'utf8')
  if (!text.includes(from)) stop(`${file} ziet er anders uit dan verwacht; voeg de app daar zelf toe.`)
  writeFileSync(file, text.replace(from, to))
}
const drawing = readFileSync(join(shared, 'ui/icons.ts'), 'utf8').match(new RegExp(`^  ${icoon}: '(.*)',$`, 'm'))?.[1]
if (!drawing) stop(`Het icoon "${icoon}" staat niet in ui/icons.ts. Teken het daar eerst.`)
if (new RegExp(`^  ${id}: `, 'm').test(readFileSync(join(shared, 'ui/theme.ts'), 'utf8'))) stop(`De kleur "${id}" staat al in theme.ts.`)

/** Licht of donker: de tekening moet minstens 3 op 1 halen. */
const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const dark = light(kleur) > 0.35
const mark = dark ? '#17191B' : '#FFFFFF'
const mix = (hex, part) => `#${[1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * part).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
const ground = (values.grond ?? mix(kleur, 0.05)).toUpperCase()

// Het icoon: Android toont de middelste 72 van 108 delen, en daarvan vult de tekening 43%.
const svg = (body, view = '0 0 24 24', back = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">${back}${body}</svg>`
const lines = (ink, width) => `<g fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${drawing}</g>`
const box = new Resvg(svg(lines('#000', 1.6))).getBBox()
const side = Math.max(box.width, box.height) / 0.43
/** De lijn is ongeveer 3% van de cirkel, net als bij de andere apps. */
const stroke = side * 0.031
const around = (size) => `${box.x + box.width / 2 - size / 2} ${box.y + box.height / 2 - size / 2} ${size} ${size}`
const png = (file, width, text) => writeFileSync(file, new Resvg(text, { fitTo: { mode: 'width', value: width } }).render().asPng())
const back = (size) => {
  const [x, y] = around(size).split(' ')
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${kleur}"/>`
}

const dir = dirOf(id)
const like = dirOf('taken')
mkdirSync(join(dir, 'assets'), { recursive: true })
mkdirSync(join(dir, 'src/app'), { recursive: true })
mkdirSync(join(dir, 'src/components'), { recursive: true })
png(join(dir, 'assets/icon-foreground.png'), 1024, svg(lines(mark, stroke), around(side * 1.5)))
png(join(dir, 'assets/icon-monochrome.png'), 1024, svg(lines('#FFFFFF', stroke), around(side * 1.5)))
png(join(dir, 'assets/icon.png'), 1024, svg(lines(mark, stroke), around(side), back(side)))
png(join(dir, 'assets/splash.png'), 512, svg(lines(mark, stroke), around(side * 0.6)))

for (const file of ['tsconfig.json', 'eas.json', 'src/app/+not-found.tsx']) cpSync(join(like, file), join(dir, file))
writeFileSync(join(dir, '.env.example'), los ? '' : readFileSync(join(like, '.env.example')))
const pack = JSON.parse(readFileSync(join(like, 'package.json'), 'utf8'))
// Widgets komen er pas bij als de app iets te tonen heeft: zie "Widgets" in de README
if (los) for (const name of ['@mini/samen', 'expo-widgets', '@expo/ui', 'expo-background-task', 'expo-task-manager']) delete pack.dependencies[name]
writeFileSync(join(dir, 'package.json'), `${JSON.stringify({ ...pack, name: id, main: 'expo-router/entry' }, null, 2)}\n`)
writeFileSync(
  join(dir, 'app.config.js'),
  `const app = require('@mini/shared/app')

module.exports = app({
  id: '${id}',
  name: '${naam}',
  version: '1.0.0',
  versionCode: 1,
  project: '',
  fill: '${kleur.toUpperCase()}',
${dark ? `  mark: '${mark}',\n` : ''}  ground: '${ground}',
  plugins: ['expo-image'],
})
`,
)

const stack = `<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.${id}Grond } }} />`
writeFileSync(
  join(dir, 'src/app/_layout.tsx'),
  los
    ? `import { useClaudeLine } from '@mini/shared/agent/line'
import { AppShell } from '@mini/shared/ui/AppShell'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'

export default function Layout() {
  useClaudeLine('${id}', acties)
  return (
    <AppShell>
      ${stack}
    </AppShell>
  )
}
`
    : `import { AppRoot } from '@mini/shared/ui/AppRoot'
import type { LoginLook } from '@mini/shared/ui/Login'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'

const look: LoginLook = {
  name: '${naam}',
  returnTo: '${id}://login',
  ground: color.${id}Grond,
  icon: '${icoon}',
  fill: color.${id},
  mark: color.${dark ? 'ink' : 'white'},
}

export default function Layout() {
  return (
    <AppRoot app="${id}" look={look} actions={acties}>
      ${stack}
    </AppRoot>
  )
}
`,
)
writeFileSync(
  join(dir, 'src/acties.ts'),
  `import { defineAction, type AnyAction } from '@mini/shared/agent/define'
import { router } from 'expo-router'

/** Alles wat je in deze app kunt doen, voor Claude. Elke knop hoort hier een actie te hebben die dezelfde functie aanroept. */
const begin = defineAction({
  name: 'open_begin',
  description: 'Gaat in ${naam} naar het beginscherm.',
  input: {},
  run: async () => {
    router.navigate('/')
    return { result: { open: 'begin' }, said: 'opende ${naam}' }
  },
})

export const acties: readonly AnyAction[] = [begin]
`,
)
writeFileSync(
  join(dir, 'src/app/index.tsx'),
  `import { toast } from '@mini/shared/lib/toast'
import { Pill } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { ${los ? 'useClaudeControl' : 'useClaudeSheet'} } from '@mini/shared/ui/${los ? 'ClaudeControl' : 'ClaudeOption'}'
import { Screen } from '@mini/shared/ui/Screen'
import { Title } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Het beginpunt: vervang de lege kaart door de held van deze app. Zie de handleiding, "Een nieuwe app maken". */
export default function Start() {
  const insets = useSafeAreaInsets()
  const { claudeButton, claudeSheet } = ${los ? 'useClaudeControl' : 'useClaudeSheet'}()
  return (
    <Screen
      ground={color.${id}Grond}
      fade={color.${id}Grond}
      bar={<Pill label="Toevoegen" icon="plus" onPress={() => toast('Dit doet nog niets.')} />}
      sheets={claudeSheet}
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 16, paddingBottom: aboveBar(insets.bottom), gap: 21 }}>
        <Title size={38} style={{ marginHorizontal: 4 }}>
          ${naam}
        </Title>
        <EmptyCard title="Nog niets" text="Hier komt wat je het eerst wilt zien." />
        {claudeButton}
      </ScrollView>
    </Screen>
  )
}
`,
)

edit(join(shared, 'ui/theme.ts'), "}\nexport const radius", `  ${id}: '${kleur.toUpperCase()}',\n  ${id}Grond: '${ground}',\n}\nexport const radius`)
edit(join(shared, 'lib/apps.ts'), '\n}\n', `\n  ${id}: { name: '${naam}', package: 'nl.jogrol.${id}' },\n}\n`)
if (!los) edit(join(shared, 'lib/apps.ts'), '\n]\n', `\n  { name: '${naam}', icon: '${icoon}', fill: color.${id}, mark: color.${dark ? 'ink' : 'white'} },\n]\n`)
edit(join(root, 'package.json'), '"scripts": {\n', `"scripts": {\n    "${id}": "npm start -w ${id}",\n`)

console.log(`apps/${id} staat klaar. Daarna:
  npm install
  npm run ${id}
Nog met de hand: een project in Expo (eas init, nummer bij project in app.config.js)${los ? '' : `, ${id}://login bij de adressen van Supabase`}, en een app die hiernaartoe springt krijgt nl.jogrol.${id} bij opens.`)
