import { Screen } from '@mini/shared/ui/Screen'
import { useTone } from '@mini/shared/ui/tone'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated'

/** Een gewone pagina. De balk met wat er speelt en de melding staan in de schil. `kleur` laat de grond meekleuren. */
export function Vlak({ children, kleur }: { children: ReactNode; kleur?: string }) {
  const { ground } = useTone()
  return (
    <Screen ground={ground} fade={kleur ? undefined : ground} toast={false}>
      {kleur && <Grond kleur={kleur} />}
      {children}
    </Screen>
  )
}

function Grond({ kleur }: { kleur: string }) {
  const stijl = useAnimatedStyle(() => ({ backgroundColor: withTiming(kleur, { duration: 700 }) }))
  return <Animated.View style={[StyleSheet.absoluteFill, stijl]} />
}
