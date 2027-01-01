const app = require('@mini/shared/app')

module.exports = app({
  id: 'taken',
  name: 'Taken',
  version: '1.2.0',
  versionCode: 3,
  project: 'e2b83bbe-ab4d-404d-8960-93286d453829',
  fill: '#2F4A73',
  ground: '#F5F7FA',
  plugins: ['expo-image', 'expo-background-task'],
  widgets: [
    { name: 'TakenLijst', title: 'Te doen', text: 'De eerste drie taken. Afvinken zonder de app te openen.', wide: 2, tall: 2 },
    { name: 'TakenRegel', title: 'Taken, smal', text: 'Wat het eerst moet, met een knop voor een nieuwe taak.', wide: 4, tall: 1 },
  ],
  shortcuts: [
    { id: 'toevoegen', label: 'Nieuwe taak', url: 'taken:///?start=toevoegen', path: 'M12,5v14M5,12h14' },
    {
      id: 'verras',
      label: 'Verras me',
      url: 'taken:///?start=verras',
      path: 'M8.5,4h7a4.5,4.5 0 0,1 4.5,4.5v7a4.5,4.5 0 0,1 -4.500,4.500h-7a4.500,4.500 0 0,1 -4.500,-4.500v-7a4.500,4.500 0 0,1 4.500,-4.500zM8.700,8.700h0.010M15.300,8.700h0.010M12,12h0.010M8.700,15.300h0.010M15.300,15.300h0.010',
    },
  ],
})
