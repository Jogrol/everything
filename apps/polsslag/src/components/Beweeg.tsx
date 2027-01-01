import { ease } from '@mini/shared/ui/theme'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { View, type DimensionValue } from 'react-native'
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated'
import { Circle, Path } from 'react-native-svg'
import type { XY } from '../reken/teken'

/**
 * De beweging van Polsslag. Alles wat gemeten is, tekent zichzelf één keer en staat dan stil; alleen het hart klopt door.
 * Staat op de telefoon minder beweging aan, dan springt Reanimated meteen naar het eind.
 */

/** Loopt van 0 naar 1, en opnieuw als de sleutel verandert. `null` wacht nog op gegevens. */
export function useTekening(sleutel: string | null, duur: number, wacht = 0) {
  const p = useSharedValue(0)
  // Vóór het beeld, anders flitst de nieuwe grafiek even helemaal op
  useLayoutEffect(() => {
    cancelAnimation(p)
    p.set(0)
    if (sleutel !== null) p.set(withDelay(wacht, withTiming(1, { duration: duur, easing: Easing.inOut(Easing.cubic) })))
  }, [sleutel, duur, wacht, p])
  return p
}

/** Laat een grafiek van links naar rechts verschijnen. */
export function Onthul({ p, breed, children }: { p: SharedValue<number>; breed: number; children: ReactNode }) {
  const stijl = useAnimatedStyle(() => ({ width: p.get() * breed }))
  return (
    <Animated.View style={[{ overflow: 'hidden' }, stijl]}>
      <View style={{ width: breed }}>{children}</View>
    </Animated.View>
  )
}
/** Verschijnt pas als de tekening bijna af is, zoals de stip aan het eind van een lijn. */
export function Slot({ p, children }: { p: SharedValue<number>; children: ReactNode }) {
  const stijl = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0.9, 1], [0, 1], 'clamp') }))
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, stijl]}>
      {children}
    </Animated.View>
  )
}

/** Een staaf of balkje dat naar zijn maat groeit, ook als die later verandert. */
export function Groei({ naar, richting, wacht = 0, style }: { naar: number; richting: 'width' | 'height'; wacht?: number; style?: object }) {
  const v = useSharedValue(0)
  const eerst = useRef(true)
  useEffect(() => {
    v.set(withDelay(eerst.current ? wacht : 0, withTiming(naar, { duration: 500, easing: ease })))
    eerst.current = false
  }, [naar, wacht, v])
  // Breedte in procenten, hoogte in punten
  const stijl = useAnimatedStyle((): { width?: DimensionValue; height?: DimensionValue } => (richting === 'width' ? { width: `${v.get() * 100}%` } : { height: v.get() }))
  return <Animated.View style={[style, stijl]} />
}

/** Telt naar een nieuw getal toe. Met `direct` meteen, want onder je vinger moet het kloppen. */
export function useTeller(doel: number | null, direct = false) {
  const rustig = useReducedMotion()
  const [nu, zetNu] = useState(doel === null || direct || rustig ? doel : doel * 0.8)
  const toon = useRef<number | null>(null)
  useEffect(() => {
    const van = toon.current ?? (doel === null ? null : doel * 0.8)
    if (doel === null || van === null || direct || rustig || van === doel) {
      toon.current = doel
      zetNu(doel)
      return
    }
    const begin = Date.now()
    let beeld = 0
    const stap = () => {
      const t = Math.min(1, (Date.now() - begin) / 500)
      toon.current = t < 1 ? van + (doel - van) * (1 - (1 - t) ** 3) : doel
      zetNu(toon.current)
      if (t < 1) beeld = requestAnimationFrame(stap)
    }
    beeld = requestAnimationFrame(stap)
    return () => cancelAnimationFrame(beeld)
  }, [doel, direct, rustig])
  return direct ? doel : nu
}

const LijnA = Animated.createAnimatedComponent(Path)
const CirkelA = Animated.createAnimatedComponent(Circle)
export const lengte = (p: XY[]) => p.reduce((a, [x, y], i) => (i ? a + Math.hypot(x - p[i - 1]![0], y - p[i - 1]![1]) : 0), 0)

/** Een lijn die zichzelf aflegt, zoals je hem gelopen hebt. */
export function Afleggen({ d, lang, p, kleur, dik }: { d: string; lang: number; p: SharedValue<number>; kleur: string; dik: number }) {
  const props = useAnimatedProps(() => ({ strokeDashoffset: (1 - p.get()) * (lang + 2) }))
  return <LijnA d={d} fill="none" stroke={kleur} strokeWidth={dik} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={[lang + 2, lang + 20]} animatedProps={props} />
}
/** Ring die meeloopt met hoe ver iets is. */
export function Ring({ deel, r, kleur, dik, midden }: { deel: number; r: number; kleur: string; dik: number; midden: [number, number] }) {
  const rond = 2 * Math.PI * r
  const v = useSharedValue(0)
  useEffect(() => v.set(withTiming(deel, { duration: 600, easing: ease })), [deel, v])
  const props = useAnimatedProps(() => ({ strokeDashoffset: rond * (1 - Math.max(0.004, v.get())) }))
  return <CirkelA cx={midden[0]} cy={midden[1]} r={r} fill="none" stroke={kleur} strokeWidth={dik} strokeLinecap="round" strokeDasharray={[rond, rond]} animatedProps={props} transform={`rotate(-90 ${midden[0]} ${midden[1]})`} />
}

/** Kring die in het tempo van je hart uit de laatste meting loopt. */
export function Kring({ x, y, slagen, kleur }: { x: number; y: number; slagen: number; kleur: string }) {
  const rustig = useReducedMotion()
  const v = useSharedValue(0)
  useEffect(() => {
    if (rustig) return
    v.set(0)
    v.set(withRepeat(withTiming(1, { duration: 120_000 / slagen, easing: Easing.out(Easing.quad) }), -1))
    return () => cancelAnimation(v)
  }, [slagen, rustig, v])
  const stijl = useAnimatedStyle(() => ({ opacity: 0.4 * (1 - v.get()), transform: [{ scale: 1 + v.get() * 1.8 }] }))
  if (rustig) return null
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 7, top: y - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: kleur }, stijl]} />
}

/**
 * Kaarten die bij het openen na elkaar op hun plek komen. Met eigen waarden: `entering` van Reanimated liet de
 * kaarten op Android onzichtbaar als er tijdens het verschijnen nieuwe gegevens binnenkwamen.
 */
export function Opkomst({ n, style, children }: { n: number; style?: object; children: ReactNode }) {
  const v = useSharedValue(0)
  useEffect(() => v.set(withDelay(120 + n * 50, withTiming(1, { duration: 280, easing: ease }))), [n, v])
  const stijl = useAnimatedStyle(() => ({ opacity: v.get(), transform: [{ translateY: (1 - v.get()) * 25 }] }))
  return <Animated.View style={[style, stijl]}>{children}</Animated.View>
}
