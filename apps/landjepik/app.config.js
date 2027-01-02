const app = require('@mini/shared/app')

module.exports = app({
  id: 'landjepik',
  name: 'Landjepik',
  version: '1.0.0',
  versionCode: 1,
  project: '',
  fill: '#9CC3DC',
  mark: '#17191B',
  ground: '#F4F8FA',
  plugins: ['expo-image', 'expo-background-task'],
})
