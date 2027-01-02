import type { useOpening } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { useTone } from '@mini/shared/ui/tone'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated'

/** Een gewone pagina. De balk met wat er speelt en de melding staan in de schil. `kleur` laat de grond meekleuren. */
export function Vlak({ children, kleur, opening }: { children: ReactNode; kleur?: string; opening?: ReturnType<typeof useOpening>['opening'] }) {
  const { ground } = useTone()
  return (
    <Screen opening={opening} ground={ground} fade={kleur ? undefined : ground} toast={false}>
      {kleur && <Grond kleur={kleur} />}
      {children}
    </Screen>
  )
}

function Grond({ kleur }: { kleur: string }) {
  const stijl = useAnimatedStyle(() => ({ backgroundColor: withTiming(kleur, { duration: 700 }) }))
  return <Animated.View style={[StyleSheet.absoluteFill, stijl]} />
}
