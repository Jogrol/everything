/**
 * De vaste instellingen van elke app, voor `app.config.js`. Een app geeft alleen op wat hem anders maakt.
 *
 * - `version` verhoog je alleen bij een nieuw installatiebestand: een update komt alleen aan bij dezelfde versie.
 * - `project` is het project in Expo waar updates naartoe gaan. Zonder project werkt de app, maar zonder updates.
 */
const KANAAL = 'telefoon'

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
  plugins = [],
  /** Gegevens die Android niet mag meenemen in een reservekopie, zoals sleutels. */
  secret = false,
  orientation = 'portrait',
  dark = false,
}) {
  return {
    name,
    slug: id,
    version,
    scheme: id,
    orientation,
    userInterfaceStyle: dark ? 'automatic' : 'light',
    icon: './assets/icon.png',
    backgroundColor: ground,
    runtimeVersion: version,
    updates: project
      ? { url: `https://u.expo.dev/${project}`, requestHeaders: { 'expo-channel-name': KANAAL }, fallbackToCacheTimeout: 0 }
      : { enabled: false },
    extra: project ? { eas: { projectId: project } } : undefined,
    android: {
      package: `nl.jogrol.${id}`,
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
      ['expo-splash-screen', { backgroundColor: fill, image: './assets/splash.png', imageWidth: 160 }],
      ...(opens.length || shortcuts.length
        ? [['@mini/shared/plugin/withHomeScreen', { opens, shortcuts: shortcuts.map((s) => ({ color: fill, ink: mark, ...s })) }]]
        : []),
    ],
    experiments: { typedRoutes: true },
  }
}
module.exports.KANAAL = KANAAL
