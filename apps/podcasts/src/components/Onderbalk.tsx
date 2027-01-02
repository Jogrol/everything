import { openApp } from '@mini/shared/lib/apps'
import { useStore } from '@mini/shared/lib/store'
import { FloatingBar } from '@mini/shared/ui/Bar'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { useSwap } from '@mini/shared/ui/motion'
import { openSheets } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { router, usePathname } from 'expo-router'
import { Pressable } from 'react-native'
import Animated from 'react-native-reanimated'
import { useNieuw } from '../kast'
import { useNu, useUitStand, wissel } from '../speler'
import { Hoes } from './Basis'
import { toon } from './bladStand'

/** Hier ligt wat er speelt onderin. De speler, meelezen en Spotify hebben hun eigen bediening. */
const BLADER = /^\/(mijn|zinnen|podcast\/.+)$/

/** Staat één keer in de schil en blijft dus liggen terwijl je bladert. Zakt weg voor de speler en voor een paneel. */
export function Onderbalk() {
  const pad = usePathname()
  const speelt = !!useNu()
  const paneel = useStore(openSheets) > 0
  const begin = pad === '/'
  const ander = useSwap(begin)
  return (
    <FloatingBar>
      {!paneel && (begin || (speelt && BLADER.test(pad))) && <Animated.View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }, ander]}>{begin ? <Begin /> : <Speelt />}</Animated.View>}
    </FloatingBar>
  )
}

const zoek = () => toon('zoek', { vraag: '' })

function Begin() {
  const v = useNu()
  const speelt = useUitStand((s) => s.speelt)
  const nieuw = useNieuw().length > 0
  const iets = !!v || nieuw
  return (
    <>
      {iets && <Round label="Zoek een podcast" icon="zoek" onPress={zoek} style={{ width: 74 }} />}
      {iets ? <Pill label={v ? (speelt ? 'Pauze' : 'Speel verder') : 'Speel nieuwste'} icon={speelt ? 'pauze' : 'speel'} onPress={() => void wissel()} /> : <Pill label="Zoek een podcast" icon="zoek" onPress={zoek} />}
      <Round label="Muziek" icon="plaat" onPress={() => openApp('muziek')} style={{ width: 74 }} />
    </>
  )
}

function Speelt() {
  const v = useNu()
  const speelt = useUitStand((s) => s.speelt)
  const ander = useSwap(v?.a.id)
  if (!v) return null
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Naar de speler, ${v.a.titel}`} onPress={() => router.navigate('/speler')} style={({ pressed }) => [{ flex: 1, minWidth: 0, height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 }, pressed && { opacity: 0.7 }]}>
        <Hoes url={v.a.hoes ?? v.p.hoes} naam={v.p.naam} maat={56} rond={28} />
        <Animated.View style={[{ flex: 1, minWidth: 0 }, ander]}>
          <Txt size={16} weight={550} numberOfLines={1}>
            {v.a.titel}
          </Txt>
          <Txt size={14} numberOfLines={1} color={color.soft}>
            {v.p.naam}
          </Txt>
        </Animated.View>
      </Pressable>
      <Round label={speelt ? 'Pauze' : 'Speel'} icon={speelt ? 'pauze' : 'speel'} box={60} size={28} onPress={() => void wissel()} />
    </>
  )
}
