import { Image } from 'expo-image'
import { useIsFocused } from 'expo-router'
import { memo, useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { cancelAnimation, Easing, makeMutable, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { Circle, G, Path } from 'react-native-svg'
import { RUSTIG } from '@mini/shared/lib/tint'

const GROEVEN = [48, 46.4, 44.8, 43.2, 41.6, 38.6, 37, 35.4, 33.8, 32.2, 30.6, 27.6, 26, 24.4, 22.8, 21.2]

/** Hoe ver de plaat die speelt gedraaid is. De balk en de draaitafel delen hem, zo draait de plaat door als de een de ander wordt. */
export const draaiHoek = makeMutable(0)

/** Een plaat in het klein: in de balk onderaan, en half uit de hoes op een pagina. */
export const MiniPlaat = memo(function MiniPlaat({ maat, kl = RUSTIG.kl, zacht = RUSTIG.zacht, draait = false, hoek: gedeeld }: { hoek?: SharedValue<number>; maat: number; kl?: string; zacht?: string; draait?: boolean }) {
  const eigen = useSharedValue(0)
  const hoek = gedeeld ?? eigen
  const stil = useReducedMotion()
  const voor = useIsFocused()
  const gaat = draait && voor && !stil
  useEffect(() => {
    if (!gaat) return cancelAnimation(hoek)
    const van = hoek.get() % 360
    hoek.set(van)
    hoek.set(withRepeat(withTiming(van + 360, { duration: 1800, easing: Easing.linear }), -1))
    return () => cancelAnimation(hoek)
  }, [gaat, hoek])
  const draai = useAnimatedStyle(() => ({ transform: [{ rotate: `${hoek.get()}deg` }] }))
  return (
    <View aria-hidden style={{ width: maat, height: maat, borderRadius: maat / 2, backgroundColor: '#141517' }}>
      <Animated.View style={[StyleSheet.absoluteFill, draai]}>
        <Svg width={maat} height={maat} viewBox="0 0 100 100">
          <G fill="none" stroke="#FFFFFF" strokeOpacity={0.13} strokeWidth={0.45}>
            {GROEVEN.map((r) => (
              <Circle key={r} cx={50} cy={50} r={r} />
            ))}
          </G>
          <Circle cx={50} cy={50} r={17} fill={kl} />
          <Path d="M33 50a17 17 0 0 0 34 0z" fill={zacht} />
          <Circle cx={50} cy={50} r={1.5} fill="#E7E9EA" />
        </Svg>
      </Animated.View>
      <Image source={require('../../assets/glans.png')} style={StyleSheet.absoluteFill} />
    </View>
  )
})
