const app = require('@mini/shared/app')

module.exports = app({
  id: 'financien',
  name: 'Financiën',
  version: '1.2.0',
  versionCode: 3,
  project: 'b92c361e-d4a8-4c7c-bd05-aae688945604',
  fill: '#1D4A3C',
  ground: '#F8F9F8',
  plugins: ['expo-image', 'expo-background-task'],
  widgets: [
    { name: 'FinancienMuur', title: 'Kosten per maand', text: 'Je muur van kosten met het bedrag per maand.', wide: 2, tall: 2 },
    { name: 'FinancienRegel', title: 'Financiën, smal', text: 'Zonder bedrag, met een knop om een post toe te voegen.', wide: 4, tall: 1 },
  ],
  shortcuts: [
    { id: 'toevoegen', label: 'Post toevoegen', url: 'financien:///?start=toevoegen', path: 'M12,5v14M5,12h14' },
    { id: 'alle', label: 'Alle posten', url: 'financien:///alle', path: 'M5,7h14M5,12h14M5,17h9' },
  ],
})
