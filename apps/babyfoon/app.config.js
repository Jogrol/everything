const app = require('@mini/shared/app')

module.exports = app({
  id: 'babyfoon',
  name: 'Babyfoon',
  version: '1.1.1',
  versionCode: 3,
  project: '406372fc-7a8b-4781-adb2-aaff6f88c70b',
  fill: '#6B4263',
  ground: '#F8F5F7',
  secret: true,
  plugins: [
    'expo-background-task',
    [
      '@config-plugins/react-native-webrtc',
      { cameraPermission: 'Om af en toe bij de baby te kijken', microphonePermission: 'Om naar de baby te luisteren' },
    ],
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
  ],
})
