const app = require('@mini/shared/app')

module.exports = app({
  id: 'recepten',
  name: 'Recepten',
  version: '1.3.0',
  versionCode: 5,
  project: '',
  fill: '#A63D29',
  ground: '#FFFFFF',
  plugins: ['expo-image'],
  opens: ['nl.jogrol.boodschappen'],
  shortcuts: [
    { id: 'zoek', label: 'Zoek recept', url: 'recepten:///alle?zoek=1', path: 'M11,5a6,6 0 1,0 0,12a6,6 0 1,0 0,-12zM15.5,15.5l4.5,4.5' },
  ],
})
