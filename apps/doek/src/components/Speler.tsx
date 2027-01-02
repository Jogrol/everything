import { useEffect, useRef, useState } from 'react'
import { AppState, Linking } from 'react-native'
import { WebView } from 'react-native-webview'

/** YouTube wil weten welke app er speelt: https://developers.google.com/youtube/terms/required-minimum-functionality */
const HIER = 'https://nl.jogrol.doek'
const pagina = (video: string) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body,#p{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style><div id="p"></div>
<script>
var p;
function zeg(s){window.ReactNativeWebView.postMessage(s)}
function onYouTubeIframeAPIReady(){p=new YT.Player('p',{width:'100%',height:'100%',videoId:${JSON.stringify(video)},playerVars:{autoplay:1,playsinline:1,rel:0,fs:0,hl:'nl',origin:'${HIER}',widget_referrer:'${HIER}'},
events:{onReady:function(){zeg('gereed');p.playVideo()},onStateChange:function(e){if(e.data===0)zeg('klaar')},onError:function(){zeg('fout')}}})}
</script><script src="https://www.youtube.com/iframe_api" onerror="zeg('fout')"></script>`

/** Zo lang mag de speler erover doen om te verschijnen. */
const GEDULD = 15_000

interface Props {
  video: string
  onKlaar: () => void
  onFout: () => void
}

/** De speler van YouTube, met zijn eigen knoppen. Er ligt nooit iets op. Meldt hij zich niet op tijd, dan is er geen verbinding. */
export function Speler({ video, onKlaar, onFout }: Props) {
  const web = useRef<WebView<object>>(null)
  const [ronde, setRonde] = useState(0)
  const klok = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    klok.current = setTimeout(onFout, GEDULD)
    return () => clearTimeout(klok.current)
  }, [onFout])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s !== 'active' && web.current?.injectJavaScript('p&&p.pauseVideo&&p.pauseVideo();true'))
    return () => sub.remove()
  }, [])
  return (
    <WebView<object>
      key={ronde}
      ref={web}
      source={{ html: pagina(video), baseUrl: HIER }}
      originWhitelist={['*']}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      javaScriptEnabled
      domStorageEnabled
      scrollEnabled={false}
      overScrollMode="never"
      setSupportMultipleWindows
      onOpenWindow={(e) => void Linking.openURL(e.nativeEvent.targetUrl)}
      onMessage={({ nativeEvent: { data } }) => {
        if (data === 'gereed') clearTimeout(klok.current)
        else if (data === 'klaar') onKlaar()
        else onFout()
      }}
      onRenderProcessGone={() => (ronde ? onFout() : setRonde(1))}
      style={{ flex: 1, backgroundColor: '#000' }}
    />
  )
}
