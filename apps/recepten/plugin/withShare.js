const { withAndroidManifest, withMainActivity, AndroidConfig } = require('expo/config-plugins')

/**
 * Zet Recepten in het menu Deel van Android. Wat een browser doorgeeft is geen link, en alleen links komen in de app aan.
 * Daarom maakt de app er bij binnenkomst een van: recepten:///ontdek?deel=…&titel=…
 */
const KOTLIN = `
  /** Gedeelde tekst wordt een link naar Ontdek. */
  private fun readShare(intent: android.content.Intent?) {
    if (intent?.action != android.content.Intent.ACTION_SEND) return
    // Heropend vanuit de lijst met recente apps: dat is niet nog eens delen
    if (intent.flags and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
    val text = intent.getStringExtra(android.content.Intent.EXTRA_TEXT) ?: return
    val title = intent.getStringExtra(android.content.Intent.EXTRA_SUBJECT) ?: ""
    intent.action = android.content.Intent.ACTION_VIEW
    intent.data = android.net.Uri.parse("SCHEME:///ontdek?deel=" + android.net.Uri.encode(text.take(2000)) + "&titel=" + android.net.Uri.encode(title.take(300)))
  }

  override fun onNewIntent(intent: android.content.Intent) {
    readShare(intent)
    super.onNewIntent(intent)
  }
`

module.exports = function withShare(config) {
  config = withAndroidManifest(config, (mod) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults)
    const filters = (activity['intent-filter'] ??= [])
    if (!filters.some((f) => f.action?.some((a) => a.$['android:name'] === 'android.intent.action.SEND'))) {
      filters.push({
        $: { 'android:label': 'Recepten' },
        action: [{ $: { 'android:name': 'android.intent.action.SEND' } }],
        category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        data: [{ $: { 'android:mimeType': 'text/plain' } }],
      })
    }
    return mod
  })
  return withMainActivity(config, (mod) => {
    let code = mod.modResults.contents
    if (code.includes('fun readShare')) return mod
    const change = (from, to) => {
      if (!code.includes(from)) throw new Error(`withShare: "${from}" staat niet in MainActivity`)
      code = code.replace(from, () => to)
    }
    change('class MainActivity : ReactActivity() {', `class MainActivity : ReactActivity() {${KOTLIN.replace('SCHEME', [config.scheme].flat()[0])}`)
    change('super.onCreate(null)', 'readShare(intent)\n    super.onCreate(null)')
    mod.modResults.contents = code
    return mod
  })
}
