const app = require('@mini/shared/app')

module.exports = app({
  id: 'muziek',
  name: 'Muziek',
  version: '1.2.0',
  versionCode: 5,
  project: 'c98e18cf-9f7e-4962-aa5d-243431fd32c6',
  fill: '#17191B',
  ground: '#F6F7F6',
  orientation: 'default',
  dark: true,
  secret: true,
  plugins: ['expo-secure-store', 'expo-web-browser', 'expo-background-task'],
})
