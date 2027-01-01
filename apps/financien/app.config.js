const app = require('@mini/shared/app')

module.exports = app({
  id: 'financien',
  name: 'Financiën',
  version: '1.2.0',
  versionCode: 3,
  project: '',
  fill: '#1D4A3C',
  ground: '#F8F9F8',
  plugins: ['expo-image'],
  shortcuts: [
    { id: 'toevoegen', label: 'Post toevoegen', url: 'financien:///?start=toevoegen', path: 'M12,5v14M5,12h14' },
    { id: 'alle', label: 'Alle posten', url: 'financien:///alle', path: 'M5,7h14M5,12h14M5,17h9' },
  ],
})
