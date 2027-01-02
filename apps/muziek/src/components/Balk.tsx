import { useStore } from '@mini/shared/lib/store'
import { FloatingBar } from '@mini/shared/ui/Bar'
import { Round } from '@mini/shared/ui/Buttons'
import { useSwap } from '@mini/shared/ui/motion'
import { openSheets } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import { usePathname, useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useTint } from '../muziek/tinten'
import { useInlog } from '../spotify/inlog'
import { nummerNu, useSpeler, wissel } from '../spotify/speler'
import { styles } from './Basis'
import { MiniPlaat } from './MiniPlaat'

/** Wat er speelt. Staat één keer in de schil en blijft dus liggen terwijl je bladert. Zakt weg voor de draaitafel en voor een paneel. */
export function Balk() {
  const pad = usePathname()
  // Verloopt de login van Spotify, dan blijft het nummer bekend maar staat de koppelknop hier
  const { binnen } = useInlog()
  const ligt = !!nummerNu(useSpeler())
  const paneel = useStore(openSheets) > 0
  return <FloatingBar>{binnen && ligt && !paneel && pad !== '/draaitafel' && pad !== '/login' && <Speelt />}</FloatingBar>
}

function Speelt() {
  const s = useSpeler()
  const k = useTone()
  const router = useRouter()
  const n = nummerNu(s)
  const tint = useTint(n?.hoesKlein ?? null)
  const nieuw = useSwap(n?.uri)
  if (!n) return null
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Naar de draaitafel, ${n.titel}`} onPress={() => router.push('/draaitafel')} style={({ pressed }) => [styles.regel, { flex: 1, minWidth: 0, gap: 12, paddingLeft: 2 }, pressed && { opacity: 0.7 }]}>
        <MiniPlaat maat={56} kl={tint.kl} zacht={tint.zacht} draait={s.speelt} />
        <Animated.View style={[{ flex: 1, minWidth: 0 }, nieuw]}>
          <Txt size={16} weight={550} numberOfLines={1}>
            {n.titel}
          </Txt>
          <Txt size={14} numberOfLines={1} color={k.soft}>
            {n.artiest}
          </Txt>
        </Animated.View>
      </Pressable>
      <Round icon={s.speelt ? 'pauze' : 'speel'} label={s.speelt ? 'Pauze' : 'Speel'} box={60} size={28} onPress={() => void wissel()} />
    </>
  )
}
