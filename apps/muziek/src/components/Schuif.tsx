import { Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

const KNOP = 26

/** Volume, van 0 tot 100. Geeft pas door als je loslaat. */
export function Schuif({ waarde, zet }: { waarde: number; zet: (v: number) => void }) {
  const k = useTone()
  const breed = useSharedValue(1)
  const nu = useSharedValue(waarde)
  useEffect(() => nu.set(waarde), [waarde, nu])
  const volg = (x: number) => {
    'worklet'
    nu.set(Math.max(0, Math.min(100, ((x - KNOP / 2) / (breed.get() - KNOP)) * 100)))
  }
  const sleep = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => volg(e.x))
    .onUpdate((e) => volg(e.x))
    .onFinalize(() => scheduleOnRN(zet, Math.round(nu.get())))
  const knop = useAnimatedStyle(() => ({ transform: [{ translateX: (nu.get() / 100) * (breed.get() - KNOP) }] }))
  const vol = useAnimatedStyle(() => ({ width: (nu.get() / 100) * (breed.get() - KNOP) + KNOP / 2 }))
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 12 }}>
      <Txt size={16} color={k.soft}>
        Volume
      </Txt>
      <GestureDetector gesture={sleep}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Volume"
          accessibilityValue={{ min: 0, max: 100, now: waarde }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => zet(Math.max(0, Math.min(100, waarde + (e.nativeEvent.actionName === 'increment' ? 10 : -10))))}
          onLayout={(e) => breed.set(e.nativeEvent.layout.width)}
          style={{ flex: 1, height: 48, justifyContent: 'center' }}
        >
          <View style={[styles.baan, { backgroundColor: k.pale }]} />
          <Animated.View style={[styles.baan, { backgroundColor: k.ink }, vol]} />
          <Animated.View style={[styles.knop, knop]} />
        </View>
      </GestureDetector>
    </View>
  )
}

const styles = StyleSheet.create({
  baan: { position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3 },
  knop: { width: KNOP, height: KNOP, borderRadius: KNOP / 2, backgroundColor: '#FFFFFF', boxShadow: '0 0 0 0.5px #17191B2B, 0 4px 12px -3px #17191B59' },
})
