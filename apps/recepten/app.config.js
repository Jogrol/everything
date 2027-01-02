const app = require('@mini/shared/app')

module.exports = app({
  id: 'recepten',
  name: 'Recepten',
  version: '1.4.0',
  versionCode: 6,
  project: 'b01029b9-d7b0-48f1-9631-dd3d69bd9f5e',
  fill: '#A63D29',
  ground: '#FFFFFF',
  plugins: ['expo-image', 'expo-background-task', 'expo-web-browser', './plugin/withShare'],
  opens: ['nl.jogrol.boodschappen'],
  widgets: [
    { name: 'ReceptenVandaag', title: 'Recept van vandaag', text: 'Elke dag een ander recept uit je verzameling.', wide: 2, tall: 2 },
  ],
  shortcuts: [
    { id: 'zoek', label: 'Zoek recept', url: 'recepten:///alle?zoek=1', path: 'M11,5a6,6 0 1,0 0,12a6,6 0 1,0 0,-12zM15.5,15.5l4.5,4.5' },
  ],
})
