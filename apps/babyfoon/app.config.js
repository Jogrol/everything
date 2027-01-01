const app = require('@mini/shared/app')

module.exports = app({
  id: 'babyfoon',
  name: 'Babyfoon',
  version: '1.0.0',
  versionCode: 1,
  project: '',
  fill: '#6B4263',
  ground: '#F8F5F7',
  secret: true,
  plugins: [
    [
      '@config-plugins/react-native-webrtc',
      { cameraPermission: 'Om af en toe bij de baby te kijken', microphonePermission: 'Om naar de baby te luisteren' },
    ],
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
  ],
})
