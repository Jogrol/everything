import { useStore } from '@mini/shared/lib/store'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { PixelRatio, StyleSheet, View } from 'react-native'
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { B, H, type Spel } from '../spel/regels'
import { stand, tel, tik } from '../spel/spel'
import { kleurVan, landkaart, tegels } from '../spel/tekening'

/** Wat er per beeld beweegt, in vakjes: x en y om en om. */
interface Beeld {
  ballen: number[]
  /** Begin, bochten en het eind van de lijn. */
  lijn: number[]
  x: number
  y: number
  /** Knippert net na een verloren leven. */
  aan: boolean
}

const neem = (s: Spel, kalm: boolean): Beeld => {
  const [x, y] = s.plek()
  return {
    ballen: s.ballen.flatMap((b) => [b.x, b.y]),
    lijn: s.hoeken.length ? [...s.hoeken.flatMap(([a, b]) => [a + 0.5, b + 0.5]), x, y] : [],
    x,
    y,
    aan: kalm || s.veilig <= 0 || Math.floor(s.veilig * 8) % 2 === 0,
  }
}

/** Het speelveld, zo groot als er past. Op het beginscherm bewegen alleen de ballen. */
export function Bord({ breed, hoog }: { breed: number; hoog: number }) {
  const pr = PixelRatio.get()
  // Hele beeldpunten per vakje: dan zie je geen naden
  const s = Math.floor(Math.min(breed / B, hoog / H) * pr) / pr
  const { spel, fase } = useStore(stand)
  const kalm = useReducedMotion()
  const beeld = useSharedValue(neem(spel, kalm))
  const schok = useSharedValue(0)
  const [bochten, setBochten] = useState(0)

  useEffect(() => {
    let id = 0
    let vorige = performance.now()
    const teken = (nu: number) => {
      tik((nu - vorige) / 1000)
      vorige = nu
      const nuSpel = stand.get().spel
      beeld.set(neem(nuSpel, kalm))
      // Een paar stukken lijn in voorraad, zodat een bocht er meteen staat
      setBochten(Math.ceil((nuSpel.hoeken.length + 3) / 8) * 8)
      id = requestAnimationFrame(teken)
    }
    id = requestAnimationFrame(teken)
    return () => cancelAnimationFrame(id)
  }, [beeld, kalm])

  useStore(tel)
  const { levens } = spel
  const vorig = useRef({ spel, levens })
  useEffect(() => {
    const was = vorig.current
    vorig.current = { spel, levens }
    if (kalm || was.spel !== spel || levens >= was.levens) return
    const naar = (x: number) => withTiming(x, { duration: 50 })
    schok.set(withSequence(naar(-6), naar(6), naar(-4), naar(3), naar(0)))
  }, [spel, levens, kalm, schok])
  const schud = useAnimatedStyle(() => ({ transform: [{ translateX: schok.get() }] }))

  if (s <= 0) return null
  return (
    <Animated.View style={[styles.bord, { width: s * B, height: s * H }, schud]} accessible accessibilityRole="image" accessibilityLabel={`Speelveld, ${Math.floor(spel.deel)} procent is van jou`}>
      <View style={styles.binnen}>
        <Land key={spelNummer(spel)} spel={spel} stuk={spel.stuk} s={s} kalm={kalm} />
        {Array.from({ length: bochten }, (_, i) => (
          <Streep key={i} i={i} s={s} beeld={beeld} />
        ))}
        {spel.ballen.map((b, i) => (
          <Bal key={`${i}${b.land}`} i={i} s={s} land={b.land} beeld={beeld} />
        ))}
        {fase !== 'thuis' && <Speler s={s} beeld={beeld} />}
      </View>
    </Animated.View>
  )
}

const nummers = new WeakMap<Spel, number>()
let laatste = 0
const spelNummer = (s: Spel) => nummers.get(s) ?? (nummers.set(s, ++laatste), laatste)

/** Een nieuw stuk verschijnt in tegels. Liggen die er, dan wordt het deel van de kaart, want één tekening is lichter. */
const Land = memo(function Land({ spel, stuk, s, kalm }: { spel: Spel; stuk: number; s: number; kalm: boolean }) {
  const [vast, setVast] = useState(stuk)
  const [weg, setWeg] = useState(stuk)
  useEffect(() => {
    if (stuk <= weg) return
    const a = setTimeout(() => setVast(stuk), kalm ? 0 : 1000)
    const b = setTimeout(() => setWeg(stuk), kalm ? 60 : 1150)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stuk, kalm])
  const kaart = useMemo(() => landkaart(spel.veld, vast, s), [spel, vast, s])
  const vers = Array.from({ length: stuk - weg }, (_, n) => weg + 1 + n)
  return (
    <>
      <Svg width={s * B} height={s * H} style={StyleSheet.absoluteFill}>
        <Path d={kaart.oever} fill={`${color.landjepikInkt}38`} />
        <Path d={kaart.kant} fill={color.white} />
        {kaart.stukken.map(({ d, kleur }, i) => (
          <Path key={i} d={d} fill={kleur} />
        ))}
        <Path d={kaart.grens} fill={color.white} />
      </Svg>
      {vers.map((n) => (
        <Stuk key={n} spel={spel} n={n} s={s} kalm={kalm} />
      ))}
    </>
  )
})

const Stuk = memo(function Stuk({ spel, n, s, kalm }: { spel: Spel; n: number; s: number; kalm: boolean }) {
  // De plek en het veld zoals ze waren toen het stuk dichtging
  const [stenen] = useState(() => tegels(spel.veld, n, spel.plek()))
  return stenen.map(({ x, y, b, h, na }) => (
    <Animated.View key={`${x}-${y}`} entering={kalm ? undefined : FadeIn.delay(na).duration(260)} style={{ position: 'absolute', left: x * s, top: y * s, width: b * s, height: h * s, backgroundColor: kleurVan(n) }} />
  ))
})

/** Recht stuk lijn, van punt i naar punt i + 1. */
function Streep({ i, s, beeld }: { i: number; s: number; beeld: SharedValue<Beeld> }) {
  const dik = s * 0.42
  const stijl = useAnimatedStyle(() => {
    const p = beeld.get().lijn
    if (p.length < i * 2 + 4) return { opacity: 0, left: 0, top: 0, width: 0, height: 0 }
    const [x, y, u, v] = [p[i * 2]!, p[i * 2 + 1]!, p[i * 2 + 2]!, p[i * 2 + 3]!]
    return { opacity: 1, left: Math.min(x, u) * s - dik / 2, top: Math.min(y, v) * s - dik / 2, width: Math.abs(u - x) * s + dik, height: Math.abs(v - y) * s + dik }
  })
  return <Animated.View style={[{ position: 'absolute', borderRadius: dik / 2, backgroundColor: color.ink }, stijl]} />
}

function Bal({ i, s, land, beeld }: { i: number; s: number; land: boolean; beeld: SharedValue<Beeld> }) {
  const r = s * 0.66
  const stijl = useAnimatedStyle(() => ({ transform: [{ translateX: (beeld.get().ballen[i * 2] ?? 0) * s - r }, { translateY: (beeld.get().ballen[i * 2 + 1] ?? 0) * s - r }] }))
  const rond = (m: number) => ({ width: m * 2, height: m * 2, borderRadius: m })
  return (
    <Animated.View style={[{ position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: land ? color.landjepikInkt : color.ink, boxShadow: '1px 2px 2px #17191B2E' }, rond(r), stijl]}>
      <View style={land ? [rond(r * 0.4), { backgroundColor: color.white }] : [rond(r * 0.23), { position: 'absolute', left: r * 0.48, top: r * 0.44, backgroundColor: color.glass }]} />
    </Animated.View>
  )
}

function Speler({ s, beeld }: { s: number; beeld: SharedValue<Beeld> }) {
  const r = s * 1.05
  const stijl = useAnimatedStyle(() => ({ opacity: beeld.get().aan ? 1 : 0, transform: [{ translateX: beeld.get().x * s - r }, { translateY: beeld.get().y * s - r }] }))
  return <Animated.View style={[{ position: 'absolute', width: r * 2, height: r * 2, borderRadius: r, borderWidth: s * 0.39, borderColor: color.ink, backgroundColor: color.white }, stijl]} />
}

/** Hoeveel er van jou is, met een streepje bij het doel. */
export function Meter({ deel, doel }: { deel: number; doel: number }) {
  const vol = useSharedValue(deel)
  useEffect(() => vol.set(withTiming(deel, { duration: 400, easing: Easing.out(Easing.cubic) })), [deel, vol])
  const stijl = useAnimatedStyle(() => ({ width: `${vol.get()}%` }))
  return (
    <View style={styles.meter} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.floor(deel) }}>
      <Animated.View style={[styles.vol, stijl]} />
      <View style={[styles.doel, { left: `${doel}%` }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  bord: { borderRadius: radius.group, backgroundColor: color.landjepik, boxShadow: shadow.card },
  binnen: { flex: 1, borderRadius: radius.group, overflow: 'hidden' },
  meter: { height: 8, borderRadius: 4, backgroundColor: color.landjepikPale },
  vol: { height: 8, borderRadius: 4, backgroundColor: color.landjepikInkt },
  doel: { position: 'absolute', top: -4, width: 2, height: 16, borderRadius: 1, backgroundColor: color.ink },
})
