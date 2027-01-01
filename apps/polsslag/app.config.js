const app = require('@mini/shared/app')

module.exports = app({
  id: 'polsslag',
  name: 'Polsslag',
  version: '1.0.0',
  versionCode: 1,
  project: '',
  fill: '#0B6E78',
  ground: '#F4F7F7',
  secret: true,
  plugins: [
    ['expo-secure-store', { configureAndroidBackup: false, faceIDPermission: false }],
    'expo-web-browser',
    'expo-background-task',
  ],
  opens: ['com.garmin.android.apps.connectmobile'],
  shortcuts: [
    { id: 'sporten', label: 'Sporten', url: 'polsslag:///sporten', path: 'M6,19c-2.5,0 -3,-3.5 -0.5,-4.2l10,-2.6C18,11.5 17.5,8 15,8H9M9,19h9' },
    { id: 'verloop', label: 'Verloop', url: 'polsslag:///verloop', path: 'M5,19v-5M10,19V9M15,19v-7M20,19V5' },
  ],
})
