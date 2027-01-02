import type { NativeStackNavigationOptions } from 'expo-router'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native'
import Animated, { LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated'
import { ease } from './theme'

/**
 * Hoe alles beweegt, voor elke app gelijk. Kies hieruit en verzin geen eigen tijden.
 * Staat op de telefoon minder beweging aan, dan springt Reanimated zelf meteen naar het eind.
 */

/** Kleur en stand: een vakje, een schakelaar, een gekozen knop. */
export const quick = { duration: 160, easing: ease }
/** Iets komt op zijn plek of gaat weg. */
export const move = { duration: 280, easing: ease }
/** Iets dat je zelf vasthield of aantikte: veert een klein beetje na. */
export const spring = { duration: 420, dampingRatio: 0.8 }
/** Iets groots: een paneel of een scherm. Veert niet na. */
export const settle = { duration: 400, dampingRatio: 1 }
/** Voor `layout` van regels en kaarten die opschuiven als er iets bij komt of weggaat. */
export const shift = LinearTransition.duration(move.duration).easing(ease)

/** Hoe een scherm verschijnt, voor `options` van een `Stack.Screen`. Kies op wat het scherm is, niet op wat mooi lijkt. */
export const screens = {
  /** Een stap dieper, en terug naar waar je was. De standaard. */
  deeper: { animation: 'ios_from_right' },
  /** Een ander hoofdscherm van dezelfde app, naast dit. */
  beside: { animation: 'fade' },
  /** Ligt even over de app heen: een speler, iets instellen. */
  over: { animation: 'slide_from_bottom' },
  /** Groeit uit wat je aantikte. Alles daarvoor staat in `Opening.tsx`, ook de beweging zelf. */
  opens: { animation: 'none', presentation: 'transparentModal', contentStyle: { backgroundColor: 'transparent' } },
} as const satisfies Record<string, NativeStackNavigationOptions>

/** Een waarde die meeloopt met een stand, en bij het eerste beeld al goed staat. */
export function useFollow(to: number, how: 'quick' | 'spring' = 'quick') {
  const v = useSharedValue(to)
  useEffect(() => v.set(how === 'spring' ? withSpring(to, spring) : withTiming(to, quick)), [to, how, v])
  return v
}

const Press = Animated.createAnimatedComponent(Pressable)

/** Alles wat je aantikt en zelf een vlak is: zakt in onder je vinger en veert terug. Voor een regel in een kaart is dit niet, die kleurt. */
export function Tap({ to = 0.96, style, onPressIn, onPressOut, ref, ...rest }: Omit<PressableProps, 'style'> & { to?: number; style?: StyleProp<ViewStyle>; ref?: RefObject<ViewInstance | null> }) {
  const down = useSharedValue(0)
  const sink = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.get() * (1 - to) }] }))
  return (
    <Press
      ref={ref}
      {...rest}
      onPressIn={(e) => {
        down.set(withTiming(1, { duration: 90 }))
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        down.set(withSpring(0, spring))
        onPressOut?.(e)
      }}
      style={[style, sink]}
    />
  )
}

/**
 * Komt bij het verschijnen op zijn plek, `n` bepaalt de volgorde. Met eigen waarden: `entering` van Reanimated laat iets
 * op Android onzichtbaar als er tijdens het verschijnen nieuwe gegevens binnenkomen. Geef een `key` om het opnieuw te laten gebeuren.
 */
export function Appear({ n = 0, rise = 14, style, children }: { n?: number; rise?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useSharedValue(0)
  useEffect(() => v.set(withDelay(Math.min(n, 8) * 45, withTiming(1, move))), [n, v])
  const come = useAnimatedStyle(() => ({ opacity: v.get(), transform: [{ translateY: (1 - v.get()) * rise }] }))
  return <Animated.View style={[style, come]}>{children}</Animated.View>
}

/** Voor inhoud die op zijn plek blijft maar wisselt, zoals onder tabs: geef de stijl aan alles wat bij `of` hoort. */
export function useSwap(of: unknown) {
  const v = useSharedValue(1)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) return void (first.current = false)
    v.set(0)
    v.set(withTiming(1, move))
  }, [of, v])
  return useAnimatedStyle(() => ({ opacity: v.get(), transform: [{ translateY: (1 - v.get()) * 10 }] }))
}

/** Draait een half rondje als iets open is, voor het pijltje erbij. */
export function Turn({ open, children }: { open: boolean; children: ReactNode }) {
  const v = useFollow(open ? 1 : 0)
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.get() * 180}deg` }] }))
  return <Animated.View style={turn}>{children}</Animated.View>
}

/** Springt even op als `of` verandert, zoals een aantal dat oploopt. */
export function Bump({ of, style, children, ...rest }: { of: unknown; style?: StyleProp<ViewStyle>; children: ReactNode; accessible?: boolean; accessibilityLabel?: string }) {
  const v = useSharedValue(1)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    v.set(1.14)
    v.set(withSpring(1, spring))
  }, [of, v])
  const bump = useAnimatedStyle(() => ({ transform: [{ scale: v.get() }] }))
  return (
    <Animated.View {...rest} style={[style, bump]}>
      {children}
    </Animated.View>
  )
}

/** Telt naar een nieuw getal toe. Met `direct` meteen, want onder je vinger moet het kloppen. `from` is waar hij de eerste keer begint, als deel van het getal. */
export function useCount(to: number | null, { direct = false, from = 1 }: { direct?: boolean; from?: number } = {}) {
  const still = useReducedMotion() || direct
  const [now, setNow] = useState(to === null || still ? to : to * from)
  const at = useRef<number | null>(null)
  useEffect(() => {
    const start = at.current ?? (to === null ? null : to * from)
    if (to === null || start === null || still || start === to) {
      at.current = to
      setNow(to)
      return
    }
    const begin = Date.now()
    let frame = 0
    const step = () => {
      const t = Math.min(1, (Date.now() - begin) / 500)
      at.current = t < 1 ? start + (to - start) * (1 - (1 - t) ** 3) : to
      setNow(at.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [to, still, from])
  return direct ? to : now
}
