/**
 * De vaste instellingen van elke app, voor `app.config.js`. Een app geeft alleen op wat hem anders maakt.
 *
 * - `version` verhoog je alleen bij een nieuw installatiebestand: een update komt alleen aan bij dezelfde versie.
 * - Met `PROEF=1` wordt het de proefversie: een eigen icoon naast de gewone app, met de code rechtstreeks van je computer
 *   (`npm run live`). Die haalt nooit updates op en heeft een eigen `scheme`, zodat links bij de goede app uitkomen.
 * - `project` is het project in Expo waar updates naartoe gaan. Zonder project werkt de app, maar zonder updates.
 */
const KANAAL = 'telefoon'
const proef = process.env.PROEF === '1'

module.exports = function app({
  id,
  name,
  version,
  versionCode,
  project,
  /** Vulling van het icoon en het startscherm. */
  fill,
  /** Tekening daarop. */
  mark = '#FFFFFF',
  ground,
  opens = [],
  shortcuts = [],
  /** Widgets voor het beginscherm: `{ name, title, text, wide, tall }`, met de maat in vakjes. De inhoud staat in `src/widgets.ts`. */
  widgets = [],
  plugins = [],
  /** Gegevens die Android niet mag meenemen in een reservekopie, zoals sleutels. */
  secret = false,
  orientation = 'portrait',
  dark = false,
}) {
  return {
    name: proef ? `${name} proef` : name,
    slug: id,
    version,
    scheme: proef ? `${id}proef` : id,
    orientation,
    userInterfaceStyle: dark ? 'automatic' : 'light',
    icon: './assets/icon.png',
    backgroundColor: ground,
    runtimeVersion: version,
    updates: project && !proef
      ? { url: `https://u.expo.dev/${project}`, requestHeaders: { 'expo-channel-name': KANAAL }, fallbackToCacheTimeout: 0 }
      : { enabled: false },
    extra: project ? { eas: { projectId: project } } : undefined,
    android: {
      package: `nl.jogrol.${id}${proef ? '.proef' : ''}`,
      versionCode,
      adaptiveIcon: {
        backgroundColor: fill,
        foregroundImage: './assets/icon-foreground.png',
        monochromeImage: './assets/icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      blockedPermissions: ['SYSTEM_ALERT_WINDOW', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'].map((p) => `android.permission.${p}`),
      ...(secret ? { allowBackup: false } : {}),
    },
    platforms: ['android', 'web'],
    web: { output: 'single', bundler: 'metro' },
    plugins: [
      'expo-router',
      'expo-sqlite',
      'expo-font',
      ...plugins,
      ...(widgets.length
        ? [
            [
              'expo-widgets',
              {
                enableAndroid: true,
                widgets: widgets.map(({ name, title, text, wide, tall }) => ({
                  name,
                  displayName: title,
                  description: text,
                  ios: null,
                  // Android rekent met zo'n 70 dp per vakje, min de marge
                  android: { targetCellWidth: wide, targetCellHeight: tall, minWidth: wide * 70 - 30, minHeight: tall * 70 - 30 },
                })),
              },
            ],
          ]
        : []),
      ['expo-splash-screen', { backgroundColor: fill, image: './assets/splash.png', imageWidth: 160 }],
      ...(opens.length || shortcuts.length
        ? [['@mini/shared/plugin/withHomeScreen', { opens, shortcuts: shortcuts.map((s) => ({ color: fill, ink: mark, ...s })) }]]
        : []),
    ],
    experiments: { typedRoutes: true },
  }
}
module.exports.KANAAL = KANAAL
