import { useStore } from '@mini/shared/lib/store'
import { useEffect, useRef, useState } from 'react'
import { AppState, Linking, View } from 'react-native'
import { WebView } from 'react-native-webview'
import { geluid } from '../stand'

/** YouTube wil weten welke app er speelt: https://developers.google.com/youtube/terms/required-minimum-functionality */
const HIER = 'https://nl.jogrol.doek'
const pagina = (video: string, aan: boolean) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body,#p{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style><div id="p"></div>
<script>
var p,klaar=false,wil=${JSON.stringify(video)},aan=${aan};
function zeg(s){window.ReactNativeWebView.postMessage(JSON.stringify({s:s,v:wil}))}
function geluid(a){aan=a;if(klaar){a?p.unMute():p.mute()}}
function laad(v){wil=v;if(!klaar)return;if(v)p.loadVideoById(v);else p.pauseVideo()}
function rust(){if(klaar)p.pauseVideo()}
function speel(){if(klaar&&wil)p.playVideo()}
function onYouTubeIframeAPIReady(){p=new YT.Player('p',{width:'100%',height:'100%',videoId:wil,playerVars:{autoplay:1,mute:aan?0:1,playsinline:1,rel:0,hl:'nl',origin:'${HIER}',widget_referrer:'${HIER}'},
events:{onReady:function(){klaar=true;geluid(aan);if(wil)p.playVideo();else p.pauseVideo()},onStateChange:function(e){if(e.data===1)zeg(wil?'speelt':'');if(e.data===1&&!wil)p.pauseVideo()},onError:function(){zeg('fout')}}})}
</script><script src="https://www.youtube.com/iframe_api" onerror="zeg('fout')"></script>`

interface Props {
  /** Leeg: er is nu geen trailer in beeld. */
  video: string | null
  boven: number
  breed: number
}

/**
 * Eén speler voor alle trailers, op een vaste plek boven de kaarten. Zo staat de volgende trailer er sneller
 * en speelt er nooit meer dan één. Er ligt nooit iets op de speler; vegen doe je eronder.
 */
export function Speler({ video, boven, breed }: Props) {
  const web = useRef<WebView<object>>(null)
  const aan = useStore(geluid)
  const [speelt, setSpeelt] = useState<string | null>(null)
  const [voor, setVoor] = useState(AppState.currentState === 'active')
  const [ronde, setRonde] = useState(0)
  /** Pas laden als er een trailer langskomt; daarna blijft hij staan. */
  const [begin, setBegin] = useState<string | null>(null)
  if (video && !begin) setBegin(video)
  const nu = voor ? video : null
  const doe = (js: string) => web.current?.injectJavaScript(`${js};true`)

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setVoor(s === 'active'))
    return () => sub.remove()
  }, [])
  useEffect(() => doe(nu ? `laad(${JSON.stringify(nu)})` : `laad(null)`), [nu, ronde])
  useEffect(() => doe(`geluid(${aan})`), [aan, ronde])

  // Blijft het webvenster omvallen, dan houden we het bij de foto en de link naar YouTube
  if (!begin || ronde > 3) return null
  const zichtbaar = !!video && speelt === video
  return (
    <View pointerEvents={zichtbaar ? 'auto' : 'none'} style={{ position: 'absolute', top: boven, left: 0, width: breed, height: (breed * 9) / 16, opacity: zichtbaar ? 1 : 0, backgroundColor: '#000' }}>
      <WebView<object>
        key={ronde}
        ref={web}
        source={{ html: pagina(nu ?? begin, aan), baseUrl: HIER }}
        originWhitelist={['*']}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        overScrollMode="never"
        setSupportMultipleWindows
        onOpenWindow={(e) => void Linking.openURL(e.nativeEvent.targetUrl)}
        onMessage={(e) => {
          const { s, v } = JSON.parse(e.nativeEvent.data) as { s: string; v: string | null }
          if (s === 'speelt') setSpeelt(v)
          else if (s === 'fout') setSpeelt(null)
        }}
        onRenderProcessGone={() => {
          setSpeelt(null)
          setRonde((n) => n + 1)
        }}
        style={{ flex: 1, backgroundColor: '#000' }}
      />
    </View>
  )
}
