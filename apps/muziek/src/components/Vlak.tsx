import { Round } from '@mini/shared/ui/Buttons'
import { Screen } from '@mini/shared/ui/Screen'
import { Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import { useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { useTint } from '../muziek/tinten'
import { nummerNu, useSpeler, wissel } from '../spotify/speler'
import { styles } from './Basis'
import { MiniPlaat } from './MiniPlaat'

/** Een gewone pagina, met onderaan de balk als er een plaat op ligt. De melding staat al in de schil. `kleur` laat de grond meekleuren. */
export function Vlak({ children, kleur }: { children: ReactNode; kleur?: string }) {
  const { ground } = useTone()
  const ligt = !!nummerNu(useSpeler())
  return (
    <Screen ground={ground} fade={kleur ? undefined : ground} toast={false} bar={ligt && <Balk />}>
      {kleur && <Grond kleur={kleur} />}
      {children}
    </Screen>
  )
}

function Grond({ kleur }: { kleur: string }) {
  const stijl = useAnimatedStyle(() => ({ backgroundColor: withTiming(kleur, { duration: 700 }) }))
  return <Animated.View style={[StyleSheet.absoluteFill, stijl]} />
}

function Balk() {
  const s = useSpeler()
  const k = useTone()
  const router = useRouter()
  const n = nummerNu(s)
  const tint = useTint(n?.hoesKlein ?? null)
  if (!n) return null
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Naar de draaitafel, ${n.titel}`} onPress={() => router.push('/draaitafel')} style={({ pressed }) => [styles.regel, { flex: 1, minWidth: 0, gap: 12, paddingLeft: 2 }, pressed && { opacity: 0.7 }]}>
        <MiniPlaat maat={56} kl={tint.kl} zacht={tint.zacht} draait={s.speelt} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={16} weight={550} numberOfLines={1}>
            {n.titel}
          </Txt>
          <Txt size={14} numberOfLines={1} color={k.soft}>
            {n.artiest}
          </Txt>
        </View>
      </Pressable>
      <Round icon={s.speelt ? 'pauze' : 'speel'} label={s.speelt ? 'Pauze' : 'Speel'} box={60} size={28} onPress={() => void wissel()} />
    </>
  )
}
