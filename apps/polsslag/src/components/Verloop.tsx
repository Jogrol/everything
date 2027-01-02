import { useStable } from '@mini/shared/lib/stable'
import { Round, Segment } from '@mini/shared/ui/Buttons'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Arrive, PullScroll, Shared, useOpen, type useOpening } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams } from 'expo-router'
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, { useAnimatedRef, useAnimatedStyle } from 'react-native-reanimated'
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg'
import { Onthul, Slot, useTekening } from './Beweeg'
import { Teller, KANT, Veeg } from './Basis'
import { useDagen } from '../garmin/opslag'
import type { Dagen } from '../garmin/vormen'
import { pad, vlak, type XY } from '../reken/teken'
import { heeftAlles, laatste, maat, MATEN, verloop, type MaatId, type Span, type Verloop as Reeks } from '../reken/verloop'

const HOOG = 216
const IDS = Object.keys(MATEN) as MaatId[]

interface Props {
  /** De tabs, als hoofdscherm. */
  bar?: ReactNode
  /** Opengeklapt uit een tegel: welke meting, tot welke dag, en hoe het weer dicht gaat. */
  begin?: MaatId
  tot?: string
  opening?: ReturnType<typeof useOpening>['opening']
  sluit?: () => void
}

/** Eén meting over een maand of langer, met alle andere eronder. */
export function Verloop({ bar, begin = 'rust', tot, opening, sluit }: Props) {
  const params = useLocalSearchParams<{ maat?: string; periode?: string }>()
  const dagen = useDagen()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const [id, zetId] = useState<MaatId>(begin)
  const [span, zetSpan] = useState<Span>('maand')
  // Uit een tegel begint het bij het getal dat daar stond
  const [i, zetI] = useState<number | null>(sluit ? 29 : null)
  const rol = useAnimatedRef<Animated.ScrollView>()
  const { claudeButton, claudeSheet } = useClaudeControl(
    'Je gezondheid staat alleen op deze telefoon. Zet je dit aan, dan krijgt Claude te horen waar je naar vraagt, terwijl deze app open is. Dat antwoord wordt niet in Thuis bewaard; het staat daarna wel in je gesprek met Claude.',
  )

  useEffect(() => {
    if (sluit) return
    if (params.maat && params.maat in MATEN) zetId(params.maat as MaatId)
    if (params.periode) zetSpan(params.periode as Span)
    zetI(null)
  }, [params.maat, params.periode, sluit])

  const m = maat(id)
  const v = useMemo(() => verloop(dagen, id, span, undefined, tot), [dagen, id, span, tot])
  const alles = useMemo(() => heeftAlles(dagen), [dagen])
  const kies = useStable((k: MaatId) => {
    zetId(k)
    zetI(null)
    rol.current?.scrollTo({ y: 0 })
  })
  const gekozen = i === null ? null : (v.punten[i] ?? null)
  const w = gekozen ? gekozen.v : v.gemiddeld
  const spans: [Span, string][] = [['maand', 'Maand'], ['jaar', 'Jaar'], ...(alles ? [['alles', 'Alles'] as [Span, string]] : [])]
  const n = v.punten.length

  return (
    <Screen opening={opening} ground={color.polsslagGrond} fade={bar ? color.polsslagGrond : undefined} bar={bar} sheets={claudeSheet}>
      <PullScroll ref={rol} contentContainerStyle={{ paddingTop: insets.top + (bar ? 16 : 12), paddingBottom: bar ? aboveBar(insets.bottom) + 10 : insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
        <Arrive style={{ paddingLeft: sluit ? 20 : KANT, paddingRight: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          {sluit && <Round label="Terug" icon="terug" size={23} box={50} fill={color.white} onPress={sluit} />}
          <Txt weight={550} color={color.soft} numberOfLines={1} style={{ flexShrink: 1 }}>
            {gekozen ? gekozen.naam[0]!.toUpperCase() + gekozen.naam.slice(1) : 'Gemiddeld'}
          </Txt>
          <Segment
            fit
            tall
            options={spans}
            value={span}
            onChange={(s) => {
              zetSpan(s)
              zetI(null)
            }}
          />
        </Arrive>
        <View style={{ paddingHorizontal: KANT, marginTop: 18, minHeight: 118 }}>
          <Shared name="getal" size={76} style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
            <Teller key={id} v={w} toon={m.toon} direct={i !== null} e={w === null ? undefined : m.eenheid} />
          </Shared>
          <Arrive>
            <Txt color={color.soft} style={{ marginTop: 6 }}>
              {v.gemiddeld === null ? 'Nog niets gemeten' : v.zin || m.naam}
            </Txt>
          </Arrive>
        </View>

        <View style={{ height: HOOG + 30, marginTop: 6 }}>
          <Grafiek sleutel={v.punten.some((p) => p.v !== null) ? `${id} ${span}` : null} v={v} i={i} staaf={!!m.staaf} toon={m.toon} breed={width} />
          <Veeg label={`${m.naam}, kijk terug`} tekst={gekozen ? `${gekozen.naam}, ${gekozen.v === null ? 'niet gemeten' : m.toon(gekozen.v)}` : 'Gemiddeld'} nu={((i ?? n - 1) + 0.5) / n} stap={1 / n} op={(deel) => zetI(Math.min(n - 1, Math.floor(deel * n)))} style={{ left: KANT, right: KANT + 40, bottom: 30 }} />
        </View>

        <Arrive n={2}>
          <Maten dagen={dagen} id={id} width={width} kies={kies} />
          <View style={{ marginTop: 14 }}>{claudeButton}</View>
        </Arrive>
      </PullScroll>
    </Screen>
  )
}

/** De tegels onder de grafiek. Los, zodat ze stil blijven staan terwijl je over de grafiek veegt. */
const Maten = memo(function Maten({ dagen, id, width, kies }: { dagen: Dagen; id: MaatId; width: number; kies: (k: MaatId) => void }) {
  const nieuwste = useMemo(() => new Map(IDS.map((k) => [k, laatste(dagen, k)])), [dagen])
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: EDGE, marginTop: 20 }}>
      {IDS.map((k) => {
        const aan = k === id
        const l = nieuwste.get(k)
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: aan }}
            accessibilityLabel={`${MATEN[k].naam}, ${l === undefined ? 'niet gemeten' : MATEN[k].toon(l)}`}
            onPress={() => kies(k)}
            style={{ width: (width - 2 * EDGE - 8) / 2, minHeight: 70, paddingVertical: 8, paddingHorizontal: 16, borderRadius: radius.group, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: aan ? color.polsslag : color.white, boxShadow: aan ? undefined : shadow.card }}
          >
            <Txt size={15} weight={550} color={aan ? color.white : color.ink} style={{ flexShrink: 1, lineHeight: 18 }}>
              {MATEN[k].naam}
            </Txt>
            <Title accessibilityRole="text" size={21} color={aan ? color.white : color.ink} style={{ letterSpacing: -0.4, fontVariant: ['tabular-nums'] }}>
              {l === undefined ? '–' : MATEN[k].toon(l)}
            </Title>
          </Pressable>
        )
      })}
    </View>
  )
})

const laag = { position: 'absolute', left: 0, top: 0 } as const

function Grafiek({ sleutel, v, i, staaf, toon, breed }: { /** Een andere maat of periode tekent zich opnieuw. */ sleutel: string | null; v: Reeks; i: number | null; staaf: boolean; toon: (w: number) => string; breed: number }) {
  const g = useMemo(() => {
    const W = v.punten.map((p) => p.v).filter((x) => x !== null)
    if (!W.length) return null
    const [a, b] = [Math.min(...W), Math.max(...W)]
    const ruim = Math.max((b - a) * 0.12, b * 0.01, 0.5)
    const laag = staaf ? 0 : Math.max(0, a - ruim)
    const hoog = staaf ? b * 1.04 || 1 : b + ruim
    const n = v.punten.length
    const vak = (breed - 2 * KANT - 40) / n
    const x = (k: number) => KANT + (k + 0.5) * vak
    const y = (w: number) => HOOG - 4 - ((w - laag) / (hoog - laag)) * (HOOG - 20)
    const lijnen: XY[][] = []
    let vorige = -9
    v.punten.forEach((p, k) => {
      if (p.v === null) return
      // Een paar dagen zonder horloge mag de lijn overbruggen, een lang gat niet
      if (k - vorige > 8) lijnen.push([])
      lijnen[lijnen.length - 1]!.push([x(k), y(p.v)])
      vorige = k
    })
    return { laag, hoog, vak, x, y, lijnen }
  }, [v, staaf, breed])
  // Reist de lijn mee vanaf een tegel, dan staat hij er al en tekent alleen een volgende keuze zich
  const open = useOpen()
  const eerste = useRef(sleutel)
  const mee = !!open && !staaf && eerste.current === sleutel
  const t = useTekening(sleutel, mee ? 0 : 650, open && eerste.current === sleutel && staaf ? 260 : 0)
  const op = useAnimatedStyle(() => ({ transform: [{ scaleY: t.get() }] }))
  const letter = { size: 14, color: color.faint, maxFontSizeMultiplier: 1.15 } as const
  const vast = useMemo(
    () => (
      <Shared name="lijn" stretch style={[laag, { left: KANT, top: 16, width: breed - 2 * KANT - 40, height: HOOG - 20 }]}>
        <View style={{ marginLeft: -KANT, marginTop: -16 }}>
          <Onthul p={t} breed={breed}>
            <Svg width={breed} height={HOOG + 2} fill="none">
              {g && !staaf && g.lijnen.map((l, k) => <Path key={`v${k}`} d={vlak(l, HOOG - 4)} fill={color.polsslag} fillOpacity={0.09} />)}
              {g && !staaf && g.lijnen.map((l, k) => (l.length > 1 ? <Path key={k} d={pad(l)} stroke={color.polsslag} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" /> : <Circle key={k} cx={l[0]![0]} cy={l[0]![1]} r={3} fill={color.polsslag} />))}
            </Svg>
          </Onthul>
        </View>
      </Shared>
    ),
    [g, t, staaf, breed],
  )
  const p = g && v.punten[i ?? v.punten.length - 1]
  const midden = { position: 'absolute', top: HOOG + 6 } as const
  return (
    <>
      <Arrive rise={0}>
        <Svg width={breed} height={HOOG + 2} fill="none">
          {[16, (HOOG + 12) / 2, HOOG - 4].map((y) => (
            <Line key={y} x1={KANT} x2={breed - KANT - 40} y1={y} y2={y} stroke={color.ink} strokeOpacity={0.08} />
          ))}
        </Svg>
      </Arrive>
      <Animated.View style={[laag, { height: HOOG - 4, overflow: 'hidden', transformOrigin: 'bottom' }, op]}>
        <Svg width={breed} height={HOOG - 4}>
          {g &&
            staaf &&
            v.punten.map((q, k) => {
              if (q.v === null) return null
              const b = Math.max(2, Math.min(18, g.vak * 0.7))
              return <Rect key={k} x={g.x(k) - b / 2} y={g.y(q.v)} width={b} height={Math.max(2, HOOG - 4 - g.y(q.v))} rx={Math.min(4, b / 2)} fill={i === null || i === k ? color.polsslag : color.polsslagLicht} />
            })}
        </Svg>
      </Animated.View>
      {vast}
      <Arrive rise={0} pointerEvents="none" style={[laag, { width: breed, height: HOOG + 30 }]}>
        <Slot p={t}>
          <Svg width={breed} height={HOOG + 2} fill="none">
            {g && !staaf && i !== null && <Line x1={g.x(i)} x2={g.x(i)} y1={8} y2={HOOG - 4} stroke={color.ink} strokeWidth={1.5} opacity={0.8} />}
            {g && !staaf && p && p.v !== null && <Circle cx={g.x(i ?? v.punten.length - 1)} cy={g.y(p.v)} r={6.5} fill={color.polsslag} stroke={color.polsslagGrond} strokeWidth={3} />}
          </Svg>
        </Slot>
        {g && (
          <>
            <Txt {...letter} style={{ position: 'absolute', right: KANT - 8, top: 6 }}>
              {toon(g.hoog)}
            </Txt>
            <Txt {...letter} style={{ position: 'absolute', right: KANT - 8, top: HOOG - 14 }}>
              {toon(g.laag)}
            </Txt>
          </>
        )}
        <Txt {...letter} style={[midden, { left: KANT }]}>
          {v.assen[0]}
        </Txt>
        <Txt {...letter} style={[midden, { left: 0, right: 40, textAlign: 'center' }]}>
          {v.assen[1]}
        </Txt>
        <Txt {...letter} style={[midden, { right: KANT + 40 }]}>
          {v.assen[2]}
        </Txt>
      </Arrive>
    </>
  )
}
