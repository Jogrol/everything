const app = require('@mini/shared/app')

module.exports = app({
  id: 'podcasts',
  name: 'Podcasts',
  version: '1.0.0',
  versionCode: 1,
  project: '1cc84a81-6373-4807-a38d-a7a5a5d76e1d',
  fill: '#B9D18C',
  mark: '#17191B',
  ground: '#F7F9F2',
  secret: true,
  opens: ['nl.jogrol.muziek', 'com.spotify.music'],
  plugins: [
    'expo-image',
    'expo-web-browser',
    'expo-secure-store',
    'expo-background-task',
    // Sonos en een enkele podcast werken zonder https
    ['expo-build-properties', { android: { usesCleartextTraffic: true } }],
  ],
  widgets: [{ name: 'PodcastsNu', title: 'Luister verder', text: 'De aflevering waar je mee bezig bent, met één tik weer aan.', wide: 4, tall: 1 }],
  shortcuts: [
    { id: 'speel', label: 'Speel verder', url: 'podcasts:///?start=speel', path: 'M8,5.5v13l10.5,-6.5z' },
    { id: 'zoek', label: 'Zoek een podcast', url: 'podcasts:///?start=zoek', path: 'M11,5a6,6 0 1,0 0.01,0zM15.5,15.5l4.5,4.5' },
  ],
})
