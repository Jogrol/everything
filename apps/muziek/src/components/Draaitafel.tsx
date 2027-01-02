import { haptic } from '@mini/shared/lib/platform'
import { Arrive, Shared } from '@mini/shared/ui/Opening'
import { Txt } from '@mini/shared/ui/Text'
import type { Tone } from '@mini/shared/ui/tone'
import { Image } from 'expo-image'
import { useIsFocused } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { memo, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { armHoek, banden, kantLetter, klok, plekOp, straalVan, type Band, type Tafel } from '../muziek/kanten'
import type { Tint } from '@mini/shared/lib/tint'
import { naar, nummerNu, plekNu, speler, type Speler } from '../spotify/speler'
import { Hoes } from './Basis'
import { draaiHoek } from './MiniPlaat'
import { matOp } from './kleur'

const BewegendeCirkel = Animated.createAnimatedComponent(Circle)
/** 33⅓ toeren is 200 graden per seconde, een single draait er 45. */
const LP = 200
const SINGLE = 270

/** Welke plaat de draaitafel voor het laatst uit de hoes haalde; een plaat die al ligt, blijft liggen. */
let gelegd = 0

export interface Sleep {
  nr: number
  ms: number
}
interface Props {
  s: Speler
  t: Tafel
  tint: Tint
  k: Tone
  /** De hoes blijft liggen; een nieuwe plaat komt erachter vandaan. Een los nummer ligt er meteen. */
  hoes: { x: number; y: number; url: string | null }
  opSleep: (waar: Sleep | null) => void
  /** Of de rest van het scherm al zichtbaar mag zijn. */
  opGereed: (gereed: boolean) => void
  /** Ligt de plaat op een metalen plateau dat eronder uitsteekt? */
  plateau?: boolean
}

const maten = (t: Tafel, los: boolean) => {
  const r = t.r * (los ? 0.7 : 1)
  return { r, buiten: r - 4, binnen: r * (los ? 0.48 : 0.405), label: r * (los ? 0.41 : 0.345) }
}
const sleutelVan = (s: Speler) => `${s.plaat?.bron.id}`

export function Draaitafel({ s, t, tint, k, hoes, opSleep, opGereed, plateau = false }: Props) {
  const stil = useReducedMotion()
  const voor = useIsFocused()
  // Wat er op het plateau ligt. Loopt even achter op de speler terwijl de plaat omdraait.
  const [ligt, zetLigt] = useState(() => ({ sleutel: sleutelVan(s), plaat: s.plaat!, kant: s.kant }))
  const ligtNu = useRef(ligt)
  const nieuw = useRef(s.opgezet !== gelegd && !stil && s.plaat!.bron.soort !== 'los')
  const klaar = ligt.sleutel === sleutelVan(s) && ligt.kant === s.kant
  const plaat = ligt.sleutel === sleutelVan(s) ? s.plaat! : ligt.plaat
  const nummers = plaat.kanten[ligt.kant] ?? plaat.kanten[0]!
  const los = plaat.bron.soort === 'los'
  const m = useMemo(() => maten(t, los), [t, los])
  const lijst = useMemo(() => banden(nummers, m.buiten, m.binnen), [nummers, m])
  // Terwijl je de arm verzet telt het nummer onder de naald
  const [onderNaald, zetOnderNaald] = useState<number | null>(null)
  const nr = onderNaald ?? (klaar ? s.nr : 0)

  const vlucht = useSharedValue(nieuw.current ? 0 : 1)
  const rest = useSharedValue(nieuw.current ? 0 : 1)
  const kantel = useSharedValue(0)
  const neer = useSharedValue(s.speelt && !nieuw.current ? 1 : 0)
  const toeren = useSharedValue(s.speelt && !nieuw.current ? LP : 0)
  // Dezelfde plaat als in de balk, dus hij draait door waar hij was
  const draai = draaiHoek
  const sleep = useSharedValue(-1)
  const straal = useSharedValue(lijst[nr] ? straalVan(lijst[nr], plekNu(s)) : m.buiten)
  const hoek = useSharedValue(s.speelt && !nieuw.current ? armHoek(t, straal.get()) : t.rust)
  const ring = useSharedValue(straal.get())
  const stand = useSharedValue({ lijst, t, nr, ms: s.ms, op: s.op, speelt: false, opgang: false, los, stil })
  const [armNeer, zetArmNeer] = useState(s.speelt && !nieuw.current)

  useEffect(() => {
    stand.set({ lijst, t, nr, ms: s.ms, op: s.op, speelt: s.speelt && klaar, opgang: armNeer, los, stil })
  }, [stand, lijst, t, nr, s.ms, s.op, s.speelt, klaar, armNeer, los, stil])

  const kader = useFrameCallback(({ timeSincePreviousFrame }) => {
    const dt = Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000)
    const nu = stand.get()
    // De plaat komt op gang en rolt uit, zoals een echte
    const doel = nu.opgang ? (nu.los ? SINGLE : LP) : 0
    toeren.set(toeren.get() + (doel - toeren.get()) * dt * 2.2)
    if (!nu.stil && toeren.get() > 0.3) draai.set((draai.get() + toeren.get() * dt) % 360)
    const band = nu.lijst[Math.min(nu.nr, nu.lijst.length - 1)]
    const pakt = sleep.get() >= 0
    if (pakt) straal.set(sleep.get())
    else if (band) straal.set(straalVan(band, nu.speelt ? nu.ms + Date.now() - nu.op : nu.ms))
    const naarHoek = pakt || nu.opgang ? armHoek(nu.t, straal.get()) : nu.t.rust
    const stap = pakt || nu.stil ? 1 : Math.min(1, dt * 5.5)
    hoek.set(hoek.get() + (naarHoek - hoek.get()) * stap)
    if (Math.abs(ring.get() - straal.get()) > 0.3) ring.set(straal.get())
  }, false)
  useEffect(() => {
    // Stil en uitgerold: dan hoeft het scherm niet elke tel opnieuw getekend te worden
    if (!voor) return kader.setActive(false)
    kader.setActive(true)
    if (armNeer) return
    const rust = setTimeout(() => kader.setActive(false), 5000)
    return () => clearTimeout(rust)
    // Ook na draaien: de arm rust liggend op een andere plek dan rechtop
  }, [voor, armNeer, kader, s.ms, s.nr, t])

  // De volgorde van de handelingen: uit de hoes, op gang, arm erop. Of: arm eraf, omdraaien, arm erop.
  const sleutel = sleutelVan(s)
  useEffect(() => {
    const tikken: ReturnType<typeof setTimeout>[] = []
    const na = (ms: number, doe: () => void) => void tikken.push(setTimeout(doe, ms))
    const ligt = ligtNu.current
    const vers = nieuw.current || (ligt.sleutel !== sleutel && !stil && s.plaat!.bron.soort !== 'los')
    const leg = () => zetLigt((ligtNu.current = { sleutel, plaat: s.plaat!, kant: s.kant }))
    const armErop = () => zetArmNeer(speler.get().speelt)
    gelegd = s.opgezet
    if (vers) {
      nieuw.current = false
      if (ligt.sleutel !== sleutel || ligt.kant !== s.kant) leg()
      zetArmNeer(false)
      opGereed(false)
      vlucht.set(0)
      rest.set(0)
      vlucht.set(withDelay(120, withTiming(1, { duration: 950, easing: Easing.bezier(0.3, 0.05, 0.15, 1) })))
      rest.set(withDelay(650, withTiming(1, { duration: 450 })))
      na(650, () => opGereed(true))
      na(900, armErop)
    } else if (ligt.sleutel !== sleutel || (stil && ligt.kant !== s.kant)) {
      leg()
      zetArmNeer(s.speelt)
      opGereed(true)
    } else if (ligt.kant !== s.kant) {
      zetArmNeer(false)
      vlucht.set(1)
      rest.set(1)
      opGereed(true)
      na(450, () => kantel.set(withTiming(90, { duration: 400, easing: Easing.bezier(0.5, 0, 0.9, 0.6) })))
      na(870, () => {
        leg()
        kantel.set(-90)
        kantel.set(withTiming(0, { duration: 520, easing: Easing.bezier(0.1, 0.5, 0.2, 1) }))
      })
      na(1300, armErop)
    } else {
      kantel.set(withTiming(0, { duration: 500 }))
      vlucht.set(withTiming(1, { duration: 600 }))
      rest.set(withTiming(1, { duration: 300 }))
      opGereed(true)
      zetArmNeer(s.speelt)
    }
    return () => tikken.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- alleen als er echt iets verandert op de plaat
  }, [sleutel, s.kant, s.speelt, s.opgezet])
  useEffect(() => neer.set(withTiming(armNeer ? 1 : 0, { duration: 350 })), [armNeer, neer])

  // Met je vinger op de plaat verzet je de arm
  const gezegd = useRef('')
  const volg = (r: number) => {
    const plek = plekOp(lijst, r)
    const nu = `${plek.nr}:${Math.floor(plek.ms / 1000)}`
    if (nu === gezegd.current) return
    if (gezegd.current && !gezegd.current.startsWith(`${plek.nr}:`)) haptic()
    gezegd.current = nu
    zetOnderNaald(plek.nr)
    opSleep(plek)
  }
  const laatLos = (r: number) => {
    gezegd.current = ''
    zetOnderNaald(null)
    opSleep(null)
    const plek = plekOp(lijst, r)
    haptic()
    void naar(ligt.kant, plek.nr, plek.ms)
  }
  const veeg = Gesture.Pan()
    .minDistance(0)
    .enabled(klaar)
    .onBegin((e) => {
      const r = Math.hypot(e.x - t.r, e.y - t.r)
      if (r > m.r + 6 || r < m.label) return
      sleep.set(Math.max(m.binnen, Math.min(m.buiten, r)))
      scheduleOnRN(volg, r)
    })
    .onUpdate((e) => {
      if (sleep.get() < 0) return
      const r = Math.hypot(e.x - t.r, e.y - t.r)
      sleep.set(Math.max(m.binnen, Math.min(m.buiten, r)))
      scheduleOnRN(volg, r)
    })
    .onFinalize(() => {
      if (sleep.get() < 0) return
      scheduleOnRN(laatLos, sleep.get())
      sleep.set(-1)
    })

  const van = { x: hoes.x + t.hoes / 2 - t.mx, y: hoes.y + t.hoes / 2 - t.my, s: (t.hoes * 0.47) / t.r }
  const vliegt = useAnimatedStyle(() => {
    const over = 1 - vlucht.get()
    return { transform: [{ translateX: van.x * over }, { translateY: van.y * over }, { scale: 1 + (van.s - 1) * over }] }
  })
  const kantelt = useAnimatedStyle(() => ({ transform: [{ perspective: 1100 }, { rotateY: `${kantel.get()}deg` }, { scale: 1 + Math.abs(kantel.get()) / 2250 }] }))
  const draait = useAnimatedStyle(() => ({ transform: [{ rotate: `${draai.get()}deg` }] }))
  const zichtbaar = useAnimatedStyle(() => ({ opacity: rest.get() }))
  const begin = lijst[Math.min(nr, lijst.length - 1)]?.buiten ?? m.buiten
  const gespeeld = useAnimatedProps(() => {
    const dik = Math.max(0.1, begin - ring.get())
    return { r: begin - dik / 2, strokeWidth: dik }
  })

  const nummer = nummerNu(s)
  const vak = { left: t.r - m.r, top: t.r - m.r, width: 2 * m.r, height: 2 * m.r }
  const plek = { position: 'absolute', left: t.mx - t.r, top: t.my - t.r, width: 2 * t.r, height: 2 * t.r } as const
  const verzet = (e: { nativeEvent: { actionName: string } }) => void naar(s.kant, s.nr, Math.max(0, plekNu(speler.get()) + (e.nativeEvent.actionName === 'increment' ? 15000 : -15000)))
  return (
    <>
      {plateau && <Plateau t={t} draait={draait} />}
      <Arrive n={5} rise={0} style={plek}>
        <Animated.View style={[styles.rond, { width: 2 * t.r, height: 2 * t.r, borderRadius: t.r, backgroundColor: plateau ? '#2A2D30' : matOp(k) }, zichtbaar]}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k.soft }} />
        </Animated.View>
      </Arrive>
      <Shared name="plaat" style={plek}>
        <Animated.View style={[styles.rond, { width: 2 * t.r, height: 2 * t.r }, vliegt]}>
          <GestureDetector gesture={veeg}>
            <Animated.View
              testID="plaat"
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Plek in het nummer"
              accessibilityValue={{ text: nummer ? `${klok(plekNu(s))} van ${klok(nummer.duur)}` : '' }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={verzet}
              style={[StyleSheet.absoluteFill, kantelt]}
            >
              <View style={[styles.vast, vak, { borderRadius: m.r, backgroundColor: '#141517', boxShadow: `0 0 0 0.5px ${k.dark ? '#FFFFFF2E' : '#00000000'}, 0 2px 3px #17191B40, 0 26px 46px -18px #17191B8C` }]} />
              <Groeven lijst={lijst} r={t.r} m={m} />
              <Svg width={2 * t.r} height={2 * t.r} style={StyleSheet.absoluteFill}>
                <BewegendeCirkel cx={t.r} cy={t.r} fill="none" stroke={tint.kl} strokeOpacity={0.72} animatedProps={gespeeld} />
                {lijst[nr] && <Path d={ringen(lijst[nr], t.r)} stroke="#FFFFFF" strokeOpacity={0.24} strokeWidth={0.7} fill="none" />}
              </Svg>
              <Animated.View style={[styles.vast, vak, draait]}>
                <Image source={require('../../assets/gloed.png')} style={StyleSheet.absoluteFill} />
              </Animated.View>
              <Image source={require('../../assets/glans.png')} style={[styles.vast, vak]} />
              <Animated.View style={[styles.vast, vak, draait]}>
                <Label m={m} tint={tint} titel={plaat.bron.titel} onder={plaat.bron.onder} kant={los ? null : ligt.kant} gat={k.dark ? tint.donker : tint.licht} />
              </Animated.View>
            </Animated.View>
          </GestureDetector>
        </Animated.View>
      </Shared>
      <Arrive pointerEvents="none" style={[styles.vast, { left: hoes.x, top: hoes.y }]}>
        <Hoes url={hoes.url} maat={t.hoes} schaduw />
      </Arrive>
      <Arrive n={2} rise={0} pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, zichtbaar]}>
          <Arm t={t} hoek={hoek} neer={neer} />
        </Animated.View>
      </Arrive>
    </>
  )
}

const METAAL = ['#F6F7F7', '#A9AFB1', '#EEF0F0', '#8F9597', '#F4F5F5', '#9DA3A5', '#F1F3F3'] as const

/** De metalen rand met de stippen waaraan je ziet dat hij draait. */
function Plateau({ t, draait }: { t: Tafel; draait: ComponentProps<typeof Animated.View>['style'] }) {
  const r = (t.r * 193) / 184
  const stip = (t.r * 188.5) / 184
  const stap = (2 * Math.PI * stip) / 144
  const vak = { position: 'absolute', left: t.mx - r, top: t.my - r, width: 2 * r, height: 2 * r } as const
  return (
    <View pointerEvents="none" style={vak}>
      <LinearGradient colors={METAAL} start={{ x: 0, y: 0.1 }} end={{ x: 1, y: 0.9 }} style={[StyleSheet.absoluteFill, { borderRadius: r, boxShadow: '0 0 0 1px #17191B33, 0 5px 12px -2px #17191B80' }]} />
      <Animated.View style={[StyleSheet.absoluteFill, draait]}>
        <Svg width={2 * r} height={2 * r}>
          <Circle cx={r} cy={r} r={stip} fill="none" stroke="#1B1E20" strokeOpacity={0.6} strokeWidth={3} strokeDasharray={[stap * 0.36, stap * 0.64]} />
        </Svg>
      </Animated.View>
    </View>
  )
}

/** Alle groeven van een band als één pad. */
function ringen(b: Band, mid: number) {
  let d = ''
  for (let r = b.buiten - 1.6; r > b.binnen + 1.4; r -= 1.9) d += cirkel(mid, r)
  return d
}
const cirkel = (mid: number, r: number) => `M${(mid - r).toFixed(1)} ${mid}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0Z`

const Groeven = memo(function Groeven({ lijst, r, m }: { lijst: Band[]; r: number; m: ReturnType<typeof maten> }) {
  return (
    <Svg width={2 * r} height={2 * r} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="zwart" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#1B1C1F" />
          <Stop offset="0.62" stopColor="#121315" />
          <Stop offset="0.97" stopColor="#17181A" />
          <Stop offset="0.993" stopColor="#2A2C2F" />
          <Stop offset="1" stopColor="#0C0D0E" />
        </RadialGradient>
      </Defs>
      <Circle cx={r} cy={r} r={m.r} fill="url(#zwart)" />
      {lijst.map((b, i) => (
        <G key={i} fill="none">
          <Path d={ringen(b, r)} stroke="#C9CDD1" strokeOpacity={0.115} strokeWidth={0.7} />
          <Circle cx={r} cy={r} r={b.binnen} stroke="#08090A" strokeWidth={2.6} />
        </G>
      ))}
      <Path d={cirkel(r, (m.binnen + m.label) / 2 + 2) + cirkel(r, m.binnen - 2)} stroke="#FFFFFF" strokeOpacity={0.13} strokeWidth={0.7} fill="none" />
    </Svg>
  )
})

const Label = memo(function Label({ m, tint, titel, onder, kant, gat }: { m: ReturnType<typeof maten>; tint: Tint; titel: string; onder: string; kant: number | null; gat: string }) {
  const los = kant === null
  const d = 2 * m.label
  const g = los ? m.label * 0.75 : 7
  const rand = d * (los ? 0.2 : 0.12)
  return (
    <View style={[styles.vast, { left: m.r - m.label, top: m.r - m.label, width: d, height: d, borderRadius: m.label, overflow: 'hidden', backgroundColor: tint.kl }]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: '50%', bottom: 0, backgroundColor: tint.zacht }} />
      <View style={{ position: 'absolute', left: rand, right: rand, top: d * (los ? 0.08 : 0.14), height: d * (los ? 0.2 : 0.3), justifyContent: 'center' }}>
        <Txt size={m.label * (los ? 0.16 : 0.185)} weight={650} color="#FFFFFF" numberOfLines={los ? 1 : 2} allowFontScaling={false} style={{ textAlign: 'center', lineHeight: m.label * 0.205 }}>
          {titel}
        </Txt>
      </View>
      <View style={{ position: 'absolute', left: rand, right: rand, top: d * (los ? 0.74 : 0.59) }}>
        <Txt size={m.label * 0.132} weight={550} color="#17191B" numberOfLines={1} allowFontScaling={false} style={{ textAlign: 'center' }}>
          {onder}
        </Txt>
        {!los && (
          <Txt size={m.label * 0.132} weight={550} color="#17191B" allowFontScaling={false} style={{ textAlign: 'center' }}>
            Kant {kantLetter(kant)}
          </Txt>
        )}
      </View>
      <View style={{ position: 'absolute', left: m.label - g / 2, top: m.label - g / 2, width: g, height: g, borderRadius: g / 2, backgroundColor: los ? gat : '#D9DCDD', boxShadow: 'inset 0 1px 2px #00000059' }} />
    </View>
  )
})

/** Ruimte rond het draaipunt in de tekening van de arm. */
const AX = 40
const AY = 64

function Arm({ t, hoek, neer }: { t: Tafel; hoek: { get(): number }; neer: { get(): number } }) {
  const draait = useAnimatedStyle(() => ({ transform: [{ rotate: `${hoek.get()}deg` }] }))
  const schaduw = useAnimatedStyle(() => {
    const los = 1 - neer.get()
    return { opacity: 0.34 - 0.14 * los, transform: [{ translateX: 5 + 8 * los }, { translateY: 7 + 11 * los }] }
  })
  const vak = { position: 'absolute' as const, left: t.px - AX, top: t.py - AY, width: 2 * AX, height: t.l + AY + 16, transformOrigin: [AX, AY, 0] as [number, number, number] }
  const kop = `translate(5 ${t.l - 20}) rotate(-19)`
  const pad = `M0 -44V${t.l - 62}Q0 ${t.l - 52} 2.5 ${t.l - 43}L7 ${t.l - 30}`
  const doek = { width: 2 * AX, height: t.l + AY + 16, viewBox: `${-AX} ${-AY} ${2 * AX} ${t.l + AY + 16}` }
  return (
    <>
      <View style={[styles.draaipunt, { left: t.px - 29, top: t.py - 29 }]} />
      <Animated.View style={[StyleSheet.absoluteFill, schaduw]}>
        <Animated.View style={[vak, draait]}>
          <Svg {...doek}>
            {[13, 9, 5].map((w) => (
              <G key={w} opacity={0.4}>
                <Path d={pad} fill="none" stroke="#000" strokeWidth={w} strokeLinecap="round" />
                <G transform={kop}>
                  <Rect x={-4.5 - w / 2} y={-14.5 - w / 2} width={9 + w} height={31 + w} rx={w / 2 + 1} fill="#000" />
                </G>
              </G>
            ))}
          </Svg>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[vak, draait]}>
        <Svg {...doek}>
          <G fill="none" strokeLinecap="round">
            <Path d={pad} stroke="#8D9496" strokeWidth={7} />
            <Path d={pad} stroke="#DDE0E1" strokeWidth={5.4} />
            <Path d={pad} stroke="#FFFFFF" strokeWidth={1.7} transform="translate(-1 0)" />
          </G>
          <Rect x={-10} y={-58} width={20} height={26} rx={4} fill="#26292C" />
          <Rect x={-6} y={-57} width={2.5} height={24} rx={1.2} fill="#FFFFFF" fillOpacity={0.28} />
          <Circle r={14} fill="#ECEEEF" stroke="#AEB4B6" strokeWidth={0.8} />
          <Circle r={5} fill="#26292C" />
          <G transform={kop}>
            <Rect x={-7} y={-17} width={14} height={36} rx={3} fill="#26292C" />
            <Rect x={-4.5} y={-14} width={2} height={28} rx={1} fill="#FFFFFF" fillOpacity={0.25} />
            <Rect x={-2} y={13} width={4} height={4} rx={1} fill="#FFFFFF" />
          </G>
        </Svg>
      </Animated.View>
    </>
  )
}

const styles = StyleSheet.create({
  rond: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  vast: { position: 'absolute' },
  draaipunt: { position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: '#E6E9EA', boxShadow: '0 0 0 0.5px #17191B24, 0 8px 18px -8px #17191B66, inset 2px 2px 5px #FFFFFF' },
})
