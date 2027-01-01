const app = require('@mini/shared/app')

module.exports = app({
  id: 'boodschappen',
  name: 'Boodschappen',
  version: '1.5.0',
  versionCode: 9,
  project: '',
  fill: '#F0C552',
  mark: '#17191B',
  ground: '#FBF8EF',
  plugins: ['expo-image'],
  opens: ['nl.jogrol.recepten'],
  shortcuts: [
    { id: 'toevoegen', label: 'Toevoegen', url: 'boodschappen:///?start=toevoegen', path: 'M12,5v14M5,12h14' },
    { id: 'jumbo', label: 'Bestel bij Jumbo', url: 'boodschappen:///?start=jumbo', path: 'M3,5h2.5l2,10h10l2,-7.5H6.2M9,19h0.01M16.5,19h0.01' },
  ],
})
