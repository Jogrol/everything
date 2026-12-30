const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins')
const fs = require('node:fs')
const path = require('node:path')

/**
 * Maakt van een app een goede buur op het beginscherm:
 * - `opens`: apps die deze app naar voren mag halen (Android verbergt andere apps standaard);
 * - `shortcuts`: het snelmenu als je het icoon ingedrukt houdt.
 */
module.exports = function withHomeScreen(config, { opens = [], shortcuts = [] }) {
  const pkg = config.android.package

  config = withAndroidManifest(config, (mod) => {
    const { manifest } = mod.modResults
    manifest.queries ??= []
    manifest.queries.push({ package: opens.map((name) => ({ $: { 'android:name': name } })) })
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults)
    activity['meta-data'] = [
      ...(activity['meta-data'] ?? []).filter((m) => m.$['android:name'] !== 'android.app.shortcuts'),
      { $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' } },
    ]
    return mod
  })

  return withDangerousMod(config, [
    'android',
    (mod) => {
      const res = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res')
      const write = (file, xml) => {
        fs.mkdirSync(path.dirname(path.join(res, file)), { recursive: true })
        fs.writeFileSync(path.join(res, file), `<?xml version="1.0" encoding="utf-8"?>\n${xml}\n`)
      }
      write('values/shortcuts.xml', `<resources>${shortcuts.map((s) => `<string name="shortcut_${s.id}">${s.label}</string>`).join('')}</resources>`)
      write(
        'xml/shortcuts.xml',
        `<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">${shortcuts
          .map(
            (s) => `
  <shortcut android:shortcutId="${s.id}" android:enabled="true" android:icon="@drawable/shortcut_${s.id}" android:shortcutShortLabel="@string/shortcut_${s.id}">
    <intent android:action="android.intent.action.VIEW" android:targetPackage="${pkg}" android:targetClass="${pkg}.MainActivity" android:data="${s.url}" />
  </shortcut>`,
          )
          .join('')}
</shortcuts>`,
      )
      for (const s of shortcuts) {
        write(
          `drawable/shortcut_${s.id}.xml`,
          `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="48dp" android:viewportWidth="48" android:viewportHeight="48">
  <path android:fillColor="${s.color}" android:pathData="M24,2a22,22 0 1,0 0,44a22,22 0 1,0 0,-44z" />
  <group android:translateX="12" android:translateY="12">
    <path android:pathData="${s.path}" android:strokeColor="${s.ink}" android:strokeWidth="2.2" android:strokeLineCap="round" android:strokeLineJoin="round" />
  </group>
</vector>`,
        )
      }
      return mod
    },
  ])
}
