const app = require('@mini/shared/app')

module.exports = app({
  id: 'polsslag',
  name: 'Polsslag',
  version: '1.2.0',
  versionCode: 3,
  project: '19eb2f9d-685a-48c5-8597-a15ca623d910',
  fill: '#0B6E78',
  ground: '#F4F7F7',
  secret: true,
  plugins: [
    ['expo-secure-store', { configureAndroidBackup: false, faceIDPermission: false }],
    'expo-web-browser',
    'expo-background-task',
  ],
  opens: ['com.garmin.android.apps.connectmobile'],
  widgets: [
    { name: 'PolsslagDag', title: 'Hartslag vandaag', text: 'De lijn van je dag met de laatste meting.', wide: 4, tall: 1 },
  ],
  shortcuts: [
    { id: 'sporten', label: 'Sporten', url: 'polsslag:///sporten', path: 'M6,19c-2.5,0 -3,-3.5 -0.5,-4.2l10,-2.6C18,11.5 17.5,8 15,8H9M9,19h9' },
    { id: 'verloop', label: 'Verloop', url: 'polsslag:///verloop', path: 'M5,19v-5M10,19V9M15,19v-7M20,19V5' },
  ],
})
