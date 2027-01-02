import { useStore } from '@mini/shared/lib/store'
import { Pill, Round, Segment } from '@mini/shared/ui/Buttons'
import { Arrive, PullScroll, Shared, useOpening } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, EDGE, shadow } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Line, Path } from 'react-native-svg'
import { Afleggen, lengte, Onthul, Slot, useTekening } from '../../components/Beweeg'
import { BalkRegel, Getal, Groot, Kaart, KANT, Veeg } from '../../components/Basis'
import { dagNaam, datumTekst, isoVan } from '../../garmin/datum'
import { leesSpoor, sporen, useSporten } from '../../garmin/opslag'
import { zorgSpoor } from '../../garmin/sync'
import type { Spoor, Sport } from '../../garmin/vormen'
import { glad, pad, pas, pasRoute, vlak, type XY } from '../../reken/teken'
import { duurTekst, klok, nl, sportNaam, tempoVan, tijd } from '../../reken/tekst'

const KAART = 322
const GRAF = 112
const ZONES = [
  ['Warm', color.polsslagLicht],
  ['Rustig', color.polsslagZacht],
  ['Pittig', color.polsslagMidden],
  ['Zwaar', color.polsslag],
  ['Maximaal', color.polsslagDiep],
] as const

export default function Loop() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const sport = useSporten().find((s) => s.id === +id)
  const spoor = useStore(sporen)[+id]
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const [mislukt, zetMislukt] = useState(false)
  const [plek, zetPlek] = useState(0.62)

  const haal = () => {
    zetMislukt(false)
    leesSpoor(+id)
    void zorgSpoor(+id).then((ok) => zetMislukt(!ok))
  }
  useEffect(haal, [id])

  const route = useMemo(() => (spoor ? pasRoute(spoor.plek, width, KAART + insets.top, 46 + insets.top / 2) : []), [spoor, width, insets.top])
  const punten = useMemo(() => route.filter((p) => p !== null), [route])
  const heeftRoute = punten.length > 10
  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/sporten')))
  // De route uit de regel groeit al getekend mee
  const [mee] = useState(heeftRoute && !!opening.origin)
  const p = useTekening(heeftRoute ? id : null, mee ? 0 : 1400, mee ? 0 : 250)
  const lang = useMemo(() => lengte(punten), [punten])
  // De kaart staat er al tijdens het laden, tenzij vaststaat dat er geen route is
  const kaart = heeftRoute || (spoor === undefined && !!sport?.afstand)
  const nu = spoor ? dichtst(spoor.tijd, plek) : 0
  const stip = route[nu] ?? null
  const knop = (
    <Arrive rise={0} style={{ position: 'absolute', left: EDGE, top: insets.top + 12 }}>
      <Round label="Terug" icon="terug" size={23} box={50} fill={color.white} onPress={close} style={{ boxShadow: shadow.bar }} />
    </Arrive>
  )

  if (!sport) {
    return (
      <Screen opening={opening} ground={color.polsslagGrond}>
        {knop}
        <Title size={32} style={{ marginTop: insets.top + 100, marginHorizontal: KANT }}>
          Deze activiteit staat er niet meer
        </Title>
      </Screen>
    )
  }
  const afstand = sport.afstand ? { w: nl(sport.afstand / 1000, 2), e: 'km' } : { w: tijd(sport.duur), e: '' }
  const t = tempoVan(sport.soort)
  const feiten = [sport.afstand && sport.snelheid ? [t.naam, t.toon(sport.snelheid), t.eenheid] : null, sport.hart ? ['Hartslag', nl(sport.hart), ''] : null, sport.calorieen ? ['Calorieën', nl(sport.calorieen), ''] : null, sport.klim && sport.klim >= 1 ? ['Geklommen', nl(sport.klim), 'm'] : null].filter((x) => x !== null)

  return (
    <Screen opening={opening} ground={color.polsslagGrond}>
      <PullScroll contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
        {kaart ? (
          <View style={{ height: KAART + insets.top }}>
            <Arrive rise={0} style={[StyleSheet.absoluteFill, { backgroundColor: color.polsslagPale }]} />
            {heeftRoute && (
              <Shared name="route">
                <Svg width={width} height={KAART + insets.top} fill="none">
                  <Path d={pad(punten)} stroke={color.white} strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" />
                  <Afleggen d={pad(punten)} lang={lang} p={p} kleur={color.polsslag} dik={5} />
                </Svg>
                <Slot p={p}>
                  <Svg width={width} height={KAART + insets.top}>
                    {stip && <Circle cx={stip[0]} cy={stip[1]} r={10} fill={color.ink} stroke={color.white} strokeWidth={4} />}
                  </Svg>
                </Slot>
              </Shared>
            )}
          </View>
        ) : (
          <View style={{ height: insets.top + 74 }} />
        )}

        <View style={{ paddingTop: 22, paddingHorizontal: KANT }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <Shared name="titel" size={24} style={{ flexShrink: 1 }}>
              <Title size={24} numberOfLines={2} style={{ letterSpacing: -0.7, lineHeight: 29 }}>
                {sportNaam(sport)}
              </Title>
            </Shared>
            <Arrive>
              <Txt size={15} color={color.faint}>
                {dagNaam(isoVan(sport.start)).slice(0, 2)} {datumTekst(isoVan(sport.start))}, {klok(sport.start)}
              </Txt>
            </Arrive>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 8 }}>
            <Shared name="getal" size={66}>
              <Groot size={66} {...afstand} />
            </Shared>
            <Arrive>{!!sport.afstand && <Getal size={23} w={tijd(sport.duur)} />}</Arrive>
          </View>
        </View>

        <Arrive n={1}>{spoor && <Grafiek spoor={spoor} sport={sport} nu={nu} plek={plek} zet={zetPlek} breed={width} />}</Arrive>
        {mislukt && (
          <View style={{ marginHorizontal: KANT, marginTop: 20, gap: 14 }}>
            <Txt color={color.soft}>De route en grafieken konden niet worden opgehaald.</Txt>
            <Pill wide pale label="Probeer opnieuw" onPress={haal} />
          </View>
        )}

        <Arrive n={2} style={{ marginTop: 14 }}>
          {feiten.length > 0 && (
            <Kaart titel="Samengevat">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, paddingBottom: 10 }}>
                {feiten.map(([n, w, e]) => (
                  <View key={n} style={{ width: '50%' }}>
                    <Txt size={15} color={color.faint}>
                      {n}
                    </Txt>
                    <Getal size={26} w={w!} e={e} />
                  </View>
                ))}
              </View>
            </Kaart>
          )}
          {!!spoor?.kms.length && <Kilometers spoor={spoor} />}
          {sport.zones && (
            <Kaart titel="Hartslagzones">
              {ZONES.map(([naam, kleur], i) => ({ naam, kleur, sec: sport.zones![i] ?? 0 }))
                .reverse()
                .map((z, i) => (
                  <BalkRegel key={z.naam} rij={i} naam={z.naam} breed={74} deel={z.sec / Math.max(...sport.zones!)} kleur={z.kleur} waarde={z.sec && z.sec < 60 ? '< 1 min' : duurTekst(z.sec)} />
                ))}
            </Kaart>
          )}
        </Arrive>
      </PullScroll>
      {knop}
    </Screen>
  )
}

function dichtst(tijden: number[], deel: number) {
  const t = (tijden[tijden.length - 1] ?? 0) * deel
  const i = tijden.findIndex((x) => x >= t)
  return i < 0 ? tijden.length - 1 : i
}

type Soort = 'hart' | 'snelheid' | 'hoogte'
function Grafiek({ spoor, sport, nu, plek, zet, breed }: { spoor: Spoor; sport: Sport; nu: number; plek: number; zet: (p: number) => void; breed: number }) {
  const t = tempoVan(sport.soort)
  const reeksen = useMemo(() => {
    // Stilstaan zou de tempolijn platdrukken
    const traag = ((sport.snelheid ?? 0) || 1) * 0.4
    const snel = glad(spoor.snelheid, 4).map((v) => (v === null ? null : Math.max(v, traag)))
    const alle: Record<Soort, (number | null)[]> = { hart: spoor.hart, snelheid: sport.afstand ? snel : [], hoogte: spoor.hoogte }
    return Object.fromEntries(Object.entries(alle).filter(([, r]) => r.filter((v) => v !== null).length > 5)) as Partial<typeof alle>
  }, [spoor, sport])
  const soorten = (['hart', 'snelheid', 'hoogte'] as const).filter((k) => reeksen[k])
  const [gekozen, kies] = useState<Soort>('hart')
  const soort = reeksen[gekozen] ? gekozen : soorten[0]
  const r = soort && reeksen[soort]
  const lijn = useMemo(() => {
    if (!r) return []
    const idx = r.flatMap((v, i) => (v === null ? [] : [i]))
    const xy = pas(
      idx.map((i): XY => [spoor.tijd[i]!, r[i]!]),
      KANT,
      breed - KANT,
      12,
      GRAF - 14,
    )
    return idx.map((i, k) => ({ i, xy: xy[k]! }))
  }, [r, spoor, breed])
  const teken = useTekening(soort ?? null, 700)
  if (!soort || !r || !lijn.length) return null

  const p = lijn.find((x) => x.i >= nu) ?? lijn[lijn.length - 1]!
  const v = r[p.i]!
  const w = soort === 'hart' ? [nl(v), 'per min'] : soort === 'hoogte' ? [nl(v), 'm'] : [t.toon(v), t.eenheid]
  const af = spoor.afstand[nu]
  const bij = [af ? `${nl(af / 1000, 1)} km` : '', tijd(spoor.tijd[nu] ?? 0)].filter(Boolean).join(', ')
  const d = lijn.map((x) => x.xy)
  const NAAM = { hart: 'Hartslag', snelheid: t.naam, hoogte: 'Hoogte' }
  return (
    <>
      {soorten.length > 1 && (
        <View style={{ marginHorizontal: EDGE, marginTop: 20 }}>
          <Segment tall options={soorten.map((k) => [k, NAAM[k]] as const)} value={soort} onChange={kies} />
        </View>
      )}
      <View style={{ paddingTop: 16, paddingHorizontal: KANT, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Getal size={30} w={w[0]!} e={w[1]} />
        <Txt size={15} color={color.faint}>
          {bij}
        </Txt>
      </View>
      <View style={{ height: GRAF, marginTop: 8 }}>
        <Onthul p={teken} breed={breed}>
          <Svg width={breed} height={GRAF} fill="none">
            <Path d={vlak(d, GRAF)} fill={color.polsslag} fillOpacity={0.12} />
            <Path d={pad(d)} stroke={color.polsslag} strokeWidth={2} strokeLinejoin="round" />
          </Svg>
        </Onthul>
        <Slot p={teken}>
          <Svg width={breed} height={GRAF} fill="none">
            <Line x1={p.xy[0]} x2={p.xy[0]} y1={4} y2={GRAF - 4} stroke={color.ink} strokeWidth={1.5} />
            <Circle cx={p.xy[0]} cy={p.xy[1]} r={6.5} fill={color.polsslag} stroke={color.polsslagGrond} strokeWidth={3} />
          </Svg>
        </Slot>
        <Veeg label="Schuif langs je activiteit" tekst={`${bij}, ${w.join(' ')}`} nu={plek} stap={0.05} op={zet} style={{ left: KANT, right: KANT }} />
      </View>
    </>
  )
}

function Kilometers({ spoor }: { spoor: Spoor }) {
  const heel = spoor.kms.filter((k) => k.m === 1000)
  const rest = spoor.kms.find((k) => k.m < 1000)
  if (!heel.length) return null
  const snelst = Math.min(...heel.map((k) => k.sec))
  const traagst = Math.max(...heel.map((k) => k.sec))
  // De snelste is vol, de traagste minstens 45%: zo zie je het verschil zonder dat het overdrijft
  const deel = (sec: number) => Math.max(0.45, 1 - ((sec - snelst) / Math.max(snelst * 0.25, traagst - snelst)) * 0.55)
  return (
    <Kaart titel="Per kilometer">
      {heel.map((k, i) => (
        <BalkRegel key={i} rij={Math.min(i, 12)} naam={String(i + 1)} breed={26} deel={deel(k.sec)} kleur={k.sec === snelst ? color.polsslag : color.polsslagZacht} waarde={tijd(k.sec)} />
      ))}
      {rest && (
        <Txt size={15} color={color.faint} style={{ marginVertical: 8 }}>
          Nog {nl(rest.m)} m in {tijd(rest.sec)}
        </Txt>
      )}
    </Kaart>
  )
}
