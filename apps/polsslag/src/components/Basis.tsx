import { Icon } from '@mini/shared/ui/Icon'
import { Tap, useCount } from '@mini/shared/ui/motion'
import { useOrigin } from '@mini/shared/ui/Opening'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { Groei } from './Beweeg'
import { pad, type XY } from '../reken/teken'

export const KANT = 24
const A = color.polsslag

/** Het ene grote getal van een scherm, met de eenheid er klein achter. */
export function Groot({ w, e, size = 76 }: { w: string; e?: string; size?: number }) {
  return (
    <Title size={size} adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.15}>
      {w}
      {!!e && <Title accessibilityRole="text" size={size * 0.34} style={{ letterSpacing: -0.5 }}>{`\u2009${e}`}</Title>}
    </Title>
  )
}
/** Groot getal dat meeloopt naar een nieuwe waarde. Apart, zodat niet het hele scherm bij elk beeldje opnieuw hoeft. */
export function Teller({ v, toon, direct, from = 0.8, ...rest }: { /** Waar hij begint te tellen; 1 als het getal al in beeld stond. */ from?: number; v: number | null; toon: (v: number) => string; /** Meteen goed, zolang je vinger op de grafiek ligt. */ direct?: boolean; e?: string; size?: number }) {
  const nu = useCount(v, { direct, from })
  return <Groot w={v === null ? '–' : toon(nu ?? v)} {...rest} />
}
/** Hetzelfde op een tegel. */
export function Getal({ w, e, size = 32, ink }: { w: string; e?: string; size?: number; ink?: string }) {
  return (
    <Title accessibilityRole="text" size={size} color={ink} numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ letterSpacing: size * -0.025, fontVariant: ['tabular-nums'] }}>
      {w}
      {!!e && (
        <Txt size={15} color={ink}>
          {`\u2009${e}`}
        </Txt>
      )}
    </Title>
  )
}

/** Met `klapt` opent het scherm erachter uit deze tegel. Wat erin staat mag een functie zijn, om te zeggen wat meereist. */
export function Tegel({ naam, label, hoog = 112, klapt, onPress, children }: { naam: string; label: string; hoog?: number; klapt?: boolean; onPress?: () => void; children: ReactNode | ((part: ReturnType<typeof useOrigin>['part']) => ReactNode) }) {
  const { ref, part, from } = useOrigin(radius.group, { color: color.white })
  return (
    <Tap ref={ref} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={label} disabled={!onPress} onPress={onPress && (() => (klapt ? from(onPress) : onPress()))} style={[styles.tegel, { minHeight: hoog }]}>
      <Txt size={15} weight={550} color={color.soft} numberOfLines={1}>
        {naam}
      </Txt>
      {typeof children === 'function' ? children(part) : children}
    </Tap>
  )
}

/** Lijntje zonder assen naast een getal. */
export function Lijntje({ punten }: { punten: XY[][] }) {
  return (
    <Svg width={74} height={28} viewBox="0 0 74 28" fill="none">
      {punten.map((p, i) => (
        <Path key={i} d={pad(p)} stroke={A} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      ))}
    </Svg>
  )
}

export function Balkje({ deel, kleur = A, spoor, wacht }: { deel: number; wacht?: number; kleur?: string; spoor?: boolean }) {
  return (
    <View style={[styles.balk, spoor && { backgroundColor: color.polsslagPale }]}>
      <Groei richting="width" naar={Math.max(0, Math.min(1, deel))} wacht={wacht} style={{ minWidth: deel > 0 ? 6 : 0, height: 10, borderRadius: 5, backgroundColor: kleur }} />
    </View>
  )
}
/** Regel met een naam, een balkje en een waarde; voor kilometers, zones en slaapfasen. */
export function BalkRegel({ naam, breed, deel, kleur, waarde, ruim, rij = 0 }: { /** De hoeveelste regel, zodat ze na elkaar groeien. */ rij?: number; naam: string; breed: number; deel: number; kleur: string; waarde: string; ruim?: boolean }) {
  return (
    <View accessible accessibilityLabel={`${naam}, ${waarde}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: ruim ? 44 : 38 }}>
      <Txt size={15} color={color.faint} numberOfLines={1} style={{ width: breed }}>
        {naam}
      </Txt>
      <Balkje deel={deel} kleur={kleur} wacht={rij * 40} />
      <Txt size={15} weight={550} style={{ fontVariant: ['tabular-nums'] }}>
        {waarde}
      </Txt>
    </View>
  )
}
export function Kaart({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <View style={styles.kaart}>
      <Txt weight={550} accessibilityRole="header" style={{ marginBottom: 8 }}>
        {titel}
      </Txt>
      {children}
    </View>
  )
}

/** Ligt over een grafiek: vegen of tikken geeft de plek van 0 tot 1. Op en neer blijft scrollen. */
export function Veeg({ label, tekst, nu, stap, op, style }: { label: string; tekst: string; nu: number; stap: number; op: (deel: number) => void; style?: object }) {
  const breed = useSharedValue(1)
  const geef = (x: number) => {
    'worklet'
    scheduleOnRN(op, Math.max(0, Math.min(1, x / breed.get())))
  }
  const sleep = Gesture.Pan().activeOffsetX([-6, 6]).failOffsetY([-14, 14]).onStart((e) => geef(e.x)).onUpdate((e) => geef(e.x))
  const tik = Gesture.Tap().onEnd((e) => geef(e.x))
  return (
    <GestureDetector gesture={Gesture.Race(sleep, tik)}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: tekst }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => op(Math.max(0, Math.min(1, nu + (e.nativeEvent.actionName === 'increment' ? stap : -stap))))}
        onLayout={(e) => breed.set(e.nativeEvent.layout.width || 1)}
        style={[StyleSheet.absoluteFill, style]}
      />
    </GestureDetector>
  )
}

const HART = 'M12 20.500C5.500 16 3 12.600 3 9a4.900 4.900 0 0 1 9-2.700A4.900 4.900 0 0 1 21 9c0 3.600-2.500 7-9 11.500z'
/** Klopt in het tempo van de laatste meting. */
export function Hartje({ slagen }: { slagen: number | null }) {
  const maat = useSharedValue(1)
  useEffect(() => {
    if (!slagen) return maat.set(1)
    const slag = 60_000 / slagen
    maat.set(withRepeat(withSequence(withTiming(1.13, { duration: slag * 0.15 }), withTiming(0.98, { duration: slag * 0.15 }), withTiming(1, { duration: slag * 0.3 }), withTiming(1, { duration: slag * 0.4 })), -1))
  }, [slagen, maat])
  const stijl = useAnimatedStyle(() => ({ transform: [{ scale: maat.get() }] }))
  return (
    <Animated.View style={stijl}>
      <Svg width={34} height={34} viewBox="0 0 24 24">
        <Path d={HART} fill={A} />
      </Svg>
    </Animated.View>
  )
}

/** De gekozen staaf valt op, de rest blijft rustig. */
export const kiesKleur = (aan: boolean) => (aan ? A : color.polsslagLicht)

export function HorlogeKnop({ tekst, label, onPress }: { tekst: string; label: string; onPress: () => void }) {
  return (
    <Tap accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.horloge}>
      <Icon name="horloge" size={21} stroke={1.7} />
      <Txt size={15} weight={550}>
        {tekst}
      </Txt>
    </Tap>
  )
}

const styles = StyleSheet.create({
  tegel: { flex: 1, minWidth: 0, paddingTop: 14, paddingHorizontal: 17, paddingBottom: 15, borderRadius: radius.group, backgroundColor: color.white, boxShadow: shadow.card, justifyContent: 'space-between', gap: 10 },
  balk: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  kaart: { marginHorizontal: 16, marginTop: 12, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 10, borderRadius: radius.group, backgroundColor: color.white, boxShadow: shadow.card },
  horloge: { minHeight: 48, paddingLeft: 12, paddingRight: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.white, boxShadow: shadow.card },
})
