import { record } from '@mini/shared/lib/log'
import { useStore } from '@mini/shared/lib/store'
import { Quiet, Round } from '@mini/shared/ui/Buttons'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useState } from 'react'
import { BackHandler, Linking, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { WebView } from 'react-native-webview'
import { fromJumbo, HOME, pageScript } from './page'
import { loginDone } from './store'
import { attach, jumbo, receive, startPage, webMode } from './web'

/** De site van Jumbo in de app: meestal onzichtbaar aan het werk, zichtbaar bij inloggen en bestellen. */
export function JumboWeb() {
  const mode = useStore(webMode)
  const { top, bottom } = useSafeAreaInsets()
  const shown = mode === 'inloggen' || mode === 'bestellen'
  const close = () => webMode.set('achtergrond')

  useEffect(() => {
    if (!shown) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => back.remove()
  }, [shown])

  // Zodra je bent ingelogd gaat het vanzelf verder
  useEffect(() => {
    if (mode !== 'inloggen') return
    let stop = false
    const look = async () => {
      while (!stop) {
        const yes = await jumbo.loggedIn(8000).catch(() => false)
        if (yes && !stop) return loginDone('auto')
        await new Promise((r) => setTimeout(r, 2500))
      }
    }
    look()
    return () => void (stop = true)
  }, [mode])

  return mode === 'uit' ? null : (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: color.white, paddingTop: top, paddingBottom: bottom }, !shown && styles.hidden]}
      pointerEvents={shown ? 'auto' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
    >
      <View style={styles.bar}>
        <Round label="Terug naar de app" icon="terug" size={22} style={{ width: 48, height: 48 }} onPress={close} />
        <Txt weight={550} numberOfLines={1} style={{ flex: 1 }}>
          {mode === 'inloggen' ? 'Inloggen bij Jumbo' : 'Bestellen bij Jumbo'}
        </Txt>
        <Quiet label="Klaar" style={{ paddingHorizontal: 12 }} onPress={() => (mode === 'inloggen' ? loginDone('zelf') : close())} />
      </View>
      <Site />
    </View>
  )
}

/** Zonder parameters: bij het inloggen staan daar geheimen in. */
const place = (url: string) => url.split(/[?#]/)[0]

function Site() {
  const [first] = useState(startPage)
  const [round, setRound] = useState(0)
  return (
    <WebView<object>
      // Android ruimt de pagina op als het geheugen krap is
      key={round}
      onRenderProcessGone={() => {
        record('jumbo', 'pagina opgeruimd door Android')
        setRound((n) => n + 1)
      }}
      ref={attach}
      source={{ uri: round ? HOME : first }}
      injectedJavaScriptBeforeContentLoaded={pageScript}
      injectedJavaScript={pageScript}
      onMessage={(e) => fromJumbo(e.nativeEvent.url) && receive(e.nativeEvent.data)}
      onError={({ nativeEvent: e }) => record('jumbo', `pagina laadt niet: ${e.code} ${e.description} ${place(e.url)}`)}
      onHttpError={({ nativeEvent: e }) => record('jumbo', `pagina geeft HTTP ${e.statusCode} ${place(e.url)}`)}
      onLoadEnd={({ nativeEvent: e }) => record('jumbo', `pagina geladen ${place(e.url)}`)}
      // Betalen kan een bank-app openen
      onShouldStartLoadWithRequest={({ url }) => {
        if (/^(https?|about|blob|data):/.test(url)) return true
        Linking.openURL(url).catch(() => {})
        return false
      }}
      originWhitelist={['*']}
      setSupportMultipleWindows={false}
      style={{ flex: 1 }}
    />
  )
}

const styles = StyleSheet.create({
  hidden: { opacity: 0, zIndex: -1 },
  bar: { height: 56, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: 1, borderBottomColor: color.line },
})
