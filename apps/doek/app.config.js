const app = require('@mini/shared/app')

module.exports = app({
  id: 'doek',
  name: 'Doek',
  version: '1.0.0',
  versionCode: 1,
  project: '25cb3c19-3ba4-4903-8905-4a00d6e5fc52',
  fill: '#EEA3B4',
  mark: '#17191B',
  ground: '#FBF6F7',
  plugins: ['expo-image', 'expo-background-task', 'expo-calendar'],
  shortcuts: [
    { id: 'trailers', label: 'Trailers', url: 'doek:///?start=trailers', path: 'M8,5.5v13l10,-6.5z' },
    { id: 'buurt', label: 'In de buurt', url: 'doek:///buurt', path: 'M12,21c-4.5,-4.6 -6.5,-7.7 -6.5,-10.7a6.5,6.5 0 0,1 13,0c0,3 -2,6.1 -6.5,10.7zM12,8v4.600' },
  ],
})
