import { Txt } from '@mini/shared/ui/Text'
import { barBottom, shadow } from '@mini/shared/ui/theme'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTint } from '../muziek/tinten'
import { nummerNu, useSpeler, wissel } from '../spotify/speler'
import { Rond, styles } from './Basis'
import { usePalet } from './kleur'
import { MiniPlaat } from './MiniPlaat'

/** Een gewone pagina, met onderaan de balk als er een plaat op ligt. */
export function Vlak({ children }: { children: ReactNode }) {
  const k = usePalet()
  const { bottom } = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: k.grond }}>
      <StatusBar style={k.donker ? 'light' : 'dark'} />
      {children}
      <LinearGradient pointerEvents="none" colors={[`${k.grond}00`, k.grond]} locations={[0, 0.85]} style={[eigen.waas, { height: barBottom(bottom) + 60 }]} />
      <Balk />
    </View>
  )
}

function Balk() {
  const s = useSpeler()
  const k = usePalet()
  const router = useRouter()
  const { bottom } = useSafeAreaInsets()
  const n = nummerNu(s)
  const tint = useTint(n?.hoesKlein ?? null)
  if (!n) return null
  return (
    <View style={[eigen.balk, { bottom: barBottom(bottom), backgroundColor: k.vlak, boxShadow: k.donker ? '0 0 0 0.5px #FFFFFF24, 0 18px 40px -18px #000000' : shadow.bar }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Naar de draaitafel, ${n.titel}`} onPress={() => router.push('/draaitafel')} style={({ pressed }) => [styles.regel, { flex: 1, minWidth: 0, gap: 12 }, pressed && { opacity: 0.7 }]}>
        <MiniPlaat maat={56} kl={tint.kl} zacht={tint.zacht} draait={s.speelt} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={16} weight={550} numberOfLines={1} color={k.ink}>
            {n.titel}
          </Txt>
          <Txt size={14} numberOfLines={1} color={k.sub}>
            {n.artiest}
          </Txt>
        </View>
      </Pressable>
      <Rond naam={s.speelt ? 'pauze' : 'speel'} label={s.speelt ? 'Pauze' : 'Speel'} maat={52} teken={28} vlak="transparent" doe={() => void wissel()} />
    </View>
  )
}

const eigen = StyleSheet.create({
  waas: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  balk: { position: 'absolute', left: 12, right: 12, height: 74, paddingLeft: 9, paddingRight: 10, borderRadius: 37, flexDirection: 'row', alignItems: 'center', gap: 4 },
})
