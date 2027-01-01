const app = require('@mini/shared/app')

module.exports = app({
  id: 'muziek',
  name: 'Muziek',
  version: '1.1.0',
  versionCode: 3,
  project: '',
  fill: '#17191B',
  ground: '#F6F7F6',
  orientation: 'default',
  dark: true,
  secret: true,
  plugins: ['expo-secure-store', 'expo-web-browser'],
})
