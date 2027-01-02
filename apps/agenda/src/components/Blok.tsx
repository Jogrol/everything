import { Arrive, Shared, useOpen } from '@mini/shared/ui/Opening'
import { color, shadow } from '@mini/shared/ui/theme'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'

/** Een afspraak op een eigen vlak, dat uit het streepje in de week groeit en onderweg zijn kleur krijgt. */
export function Blok({ sleutel, kleur, rond, n = 0, children }: { sleutel: string; kleur: string; rond: number; n?: number; children: ReactNode }) {
  const v = useOpen()
  const streep = useAnimatedStyle(() => ({ opacity: v ? Math.max(0, 1 - v.get() * 1.3) : 0 }))
  return (
    <View>
      <Arrive n={n} rise={0} style={[StyleSheet.absoluteFill, { borderRadius: rond, boxShadow: kleur === color.white ? shadow.card : undefined }]} />
      <Shared name={sleutel} crop radius={rond} style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, backgroundColor: kleur }}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.agendaBlok }, streep]} />
        </View>
      </Shared>
      <Arrive n={n} rise={0} style={{ borderRadius: rond, overflow: 'hidden' }}>
        {children}
      </Arrive>
    </View>
  )
}
