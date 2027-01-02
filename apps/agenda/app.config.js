const app = require('@mini/shared/app')

module.exports = app({
  id: 'agenda',
  name: 'Agenda',
  version: '1.0.0',
  versionCode: 1,
  project: '76338818-c0b1-4993-9254-71d24968037f',
  fill: '#9CC3DC',
  mark: '#17191B',
  ground: '#F5F8FA',
  opens: ['nl.jogrol.taken'],
  plugins: ['expo-image', 'expo-background-task'],
  widgets: [{ name: 'AgendaRegel', title: 'Agenda', text: 'Je volgende afspraak, met een knop voor een nieuwe.', wide: 4, tall: 1 }],
  shortcuts: [
    { id: 'toevoegen', label: 'Nieuwe afspraak', url: 'agenda:///?start=toevoegen', path: 'M12,5v14M5,12h14' },
    { id: 'zoeken', label: 'Zoeken', url: 'agenda:///?start=zoeken', path: 'M5,11a6,6 0 1,0 12,0a6,6 0 1,0 -12,0M15.5,15.5l4.5,4.5' },
  ],
})
