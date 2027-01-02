import { move, quick, spring } from '@mini/shared/ui/motion'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

/** Hoe ver iets inschuift als je niet veegde maar tikte, of als Claude naar een andere dag ging. */
const STAP = 36

/**
 * Inhoud die je opzij veegt: hij volgt je vinger, schuift weg en de volgende komt erachteraan.
 * `van` zegt wat er staat en moet oplopen in de tijd, zoals een datum; `onVeeg` krijgt 1 voor verder en -1 voor terug.
 */
export function Veeg({ van, onVeeg, style, children }: { van: string; onVeeg: (kant: 1 | -1) => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { width } = useFrame()
  const x = useSharedValue(0)
  const zicht = useSharedValue(1)
  const was = useRef(van)
  const geveegd = useRef(false)

  const wissel = (kant: 1 | -1) => {
    geveegd.current = true
    onVeeg(kant)
  }
  // Vóór het tekenen, zodat de nieuwe inhoud nooit eerst op de oude plek staat
  useLayoutEffect(() => {
    if (was.current === van) return
    const kant = van > was.current ? 1 : -1
    was.current = van
    x.set(kant * (geveegd.current ? width : STAP))
    zicht.set(geveegd.current ? 1 : 0)
    geveegd.current = false
    x.set(withTiming(0, move))
    zicht.set(withTiming(1, move))
  }, [van, width, x, zicht])

  const veeg = Gesture.Pan()
    .activeOffsetX([-18, 18])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      x.set(e.translationX)
    })
    .onEnd((e) => {
      const ver = Math.abs(e.translationX) > width * 0.22 || (Math.abs(e.velocityX) > 500 && e.velocityX * e.translationX > 0)
      if (!ver) return void x.set(withSpring(0, spring))
      const kant = e.translationX < 0 ? 1 : -1
      x.set(withTiming(-kant * width, quick, (klaar) => {
        if (klaar) scheduleOnRN(wissel, kant)
      }))
    })
    .onFinalize((_, gelukt) => {
      if (!gelukt) x.set(withSpring(0, spring))
    })
  const schuif = useAnimatedStyle(() => ({ opacity: zicht.get(), transform: [{ translateX: x.get() }] }))
  return (
    <GestureDetector gesture={veeg}>
      <Animated.View style={[style, schuif]} collapsable={false}>
        {children}
      </Animated.View>
    </GestureDetector>
  )
}
