import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { spring } from './motion'

interface Props {
  name: IconName
  size: number
  stroke?: number
  color?: string
  /** Begint als deze tekening, bijvoorbeeld die van het vorige scherm op dezelfde plek. */
  from?: IconName
}

/** Een tekening die in de volgende draait als `name` verandert. */
export function Glyph({ name, from, ...look }: Props) {
  const [pair, setPair] = useState({ now: name, was: from === name ? undefined : from })
  if (pair.now !== name) setPair({ now: name, was: pair.now })
  const v = useSharedValue(pair.was ? 0 : 1)
  useEffect(() => {
    if (!pair.was) return
    v.set(0)
    v.set(withSpring(1, spring))
  }, [pair, v])
  const come = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get()), transform: [{ rotate: `${(v.get() - 1) * 90}deg` }, { scale: 0.5 + v.get() * 0.5 }] }))
  const go = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - v.get() * 1.6), transform: [{ rotate: `${v.get() * 90}deg` }, { scale: 1 - v.get() * 0.5 }] }))
  if (!pair.was) return <Icon name={name} {...look} />
  return (
    <View>
      <Animated.View style={come}>
        <Icon name={pair.now} {...look} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, go]}>
        <Icon name={pair.was} {...look} />
      </Animated.View>
    </View>
  )
}
