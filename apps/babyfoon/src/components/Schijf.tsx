import { quick } from '@mini/shared/ui/motion'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import type { Kleuren } from '../kleuren'

const MAAT = 236

/** De kamer in één oogopslag, ook van een afstand: bleek is rustig, vol is geluid, rood is geen contact. */
export function Schijf({ kop, sub, stand, niveau, k }: { kop: string; sub: string; stand: 'rustig' | 'geluid' | 'weg'; niveau: number; k: Kleuren }) {
  const stil = useReducedMotion()
  const n = useSharedValue(0)
  useEffect(() => n.set(withTiming(stand === 'weg' || stil ? 0 : niveau, { duration: 300 })), [n, niveau, stand, stil])
  const binnen = useAnimatedStyle(() => ({ transform: [{ scale: 1 + n.get() * 0.17 }] }))
  const buiten = useAnimatedStyle(() => ({ transform: [{ scale: 1 + n.get() * 0.36 }] }))
  const vol = stand !== 'rustig'
  const tint = stand === 'weg' ? color.danger : stand === 'geluid' ? k.accent : k.zacht
  const vlak = useAnimatedStyle(() => ({ backgroundColor: withTiming(tint, quick) }))
  const ring = [styles.rond, { backgroundColor: stand === 'geluid' ? k.accent : k.stil }]
  return (
    <View style={{ width: MAAT, height: MAAT, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[ring, { opacity: 0.16 }, buiten]} />
      <Animated.View style={[ring, { opacity: 0.26 }, binnen]} />
      <Animated.View style={[styles.rond, vlak]} />
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${kop.replace('\n', ' ')}, ${sub}`} style={{ alignItems: 'center', gap: 10, paddingHorizontal: 20 }}>
        <Title size={kop.length > 8 ? 42 : 56} color={vol ? color.white : k.ink} style={{ textAlign: 'center' }}>
          {kop}
        </Title>
        <Txt size={16} color={vol ? color.white : k.soft} style={{ textAlign: 'center' }}>
          {sub}
        </Txt>
      </View>
    </View>
  )
}
const styles = StyleSheet.create({ rond: { position: 'absolute', width: MAAT, height: MAAT, borderRadius: MAAT / 2 } })
