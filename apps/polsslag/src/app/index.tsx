import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Appear } from '@mini/shared/ui/motion'
import { Screen } from '@mini/shared/ui/Screen'
import { Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Rect } from 'react-native-svg'
import { Balk } from '../components/Balk'
import { Balkje, Getal, Teller, Hartje, HorlogeKnop, KANT, Lijntje, Tegel } from '../components/Basis'
import { HartLijn } from '../components/HartLijn'
import { FOUT, HorlogeBlad } from '../components/HorlogeBlad'
import { Koppel, welkom } from '../components/Koppel'
import { SportRij } from '../components/SportRij'
import { dagNaam, datumTekst, isoVan, minuutVan, plus, vandaag, verschil } from '../garmin/datum'
import { leesLijn, lijnen, stand, useDagen, useSporten, useStand } from '../garmin/opslag'
import { ververs, zorgLijn } from '../garmin/sync'
import type { Dagen, Nacht, Punt } from '../garmin/vormen'
import { delen, dichtbij, type XY } from '../reken/teken'
import { dagTekst, duurTekst, klokMin, nl, sportNaam, syncTekst, tempoTekst, uurMin } from '../reken/tekst'
import { MATEN, reeksRust, type MaatId } from '../reken/verloop'

export default function Begin() {
  const { gekoppeld } = useStand()
  const nieuw = useStore(welkom)
  return gekoppeld && !nieuw ? <Dag /> : <Koppel />
}

const NIETS: Punt[] = []
const GEEN: Dagen[string] = {}
const BALK = <Balk nu="/" />

function Dag() {
  const s = useStand()
  const dagen = useDagen()
  const alleSporten = useSporten()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const [terug, zetTerug] = useState(0)
  const [m, zetM] = useState<number | null>(null)
  const [blad, zetBlad] = useState(false)
  const nu = vandaag()
  // Claude kiest een dag of opent het paneel van het horloge
  const gevraagd = useLocalSearchParams<{ dag?: string; paneel?: string }>()
  useEffect(() => {
    if (!gevraagd.dag && !gevraagd.paneel) return
    router.setParams({ dag: undefined, paneel: undefined })
    if (gevraagd.dag) {
      zetTerug(Math.max(0, verschil(gevraagd.dag, vandaag())))
      zetM(null)
    }
    zetBlad(gevraagd.paneel === 'horloge')
  }, [gevraagd.dag, gevraagd.paneel, router])
  const dag = plus(nu, -terug)
  const lijn = useStore(lijnen)[dag]

  useEffect(() => {
    leesLijn(dag)
    void zorgLijn(dag).then((ok) => ok || toast(`${FOUT.offline}.`))
  }, [dag])

  const d = dagen[dag] ?? GEEN
  const hart = lijn?.hart ?? NIETS
  const energie = lijn?.energie ?? NIETS
  const vanDag = useMemo(() => alleSporten.filter((x) => isoVan(x.start) === dag), [alleSporten, dag])
  const lijst = useMemo(() => (vanDag.length || terug ? vanDag : alleSporten.slice(0, 1)), [vanDag, terug, alleSporten])

  const punt = m === null ? hart[hart.length - 1] : hart.find((p) => p[0] >= m)
  const gemiddeld = terug && m === null && hart.length ? Math.round(hart.reduce((a, p) => a + p[1], 0) / hart.length) : null
  const min = punt?.[0]
  const sport = min === undefined || gemiddeld ? undefined : vanDag.find((x) => min >= minuutVan(x.start, dag) && min <= minuutVan(x.start, dag) + x.duur / 60)
  const slaapt = min !== undefined && !gemiddeld && !!d.nacht && min >= minuutVan(d.nacht.van, dag) && min < minuutVan(d.nacht.tot, dag)
  const wat = gemiddeld ? 'Gemiddeld' : sport ? sportNaam(sport) : slaapt ? 'Slaap' : m === null && punt ? 'Laatst' : ''
  const en = m === null ? (energie[energie.length - 1]?.[1] ?? d.energieNu) : dichtbij(energie, m)?.[1]

  const blader = (n: number) => {
    zetTerug((t) => Math.max(0, t + n))
    zetM(null)
  }
  const naar = (maat: MaatId) => () => router.push({ pathname: '/meting/[maat]', params: { maat, dag } })
  const maten = (w: number | undefined, id: MaatId) => (w === undefined ? '–' : MATEN[id].toon(w))

  // Terwijl je over de dag veegt verandert hier niets, dus tekenen we het ook niet opnieuw
  const boven = useMemo(
    () => (
      <Appear n={0} style={{ flexDirection: 'row', gap: 10 }}>
        <Tegel klapt naam="Slaap" label={d.nacht ? `Slaap, ${duurTekst(d.nacht.duur * 60)}` : 'Slaap, niet gemeten'} onPress={d.nacht ? () => router.push(`/slaap/${dag}`) : undefined}>
          {(part) => (
            <>
              <View ref={part('getal', { size: 32 })} collapsable={false} style={{ alignSelf: 'flex-start' }}>
                <Getal w={d.nacht ? uurMin(d.nacht.duur) : '–'} e={d.nacht && 'u'} />
              </View>
              <Fasen nacht={d.nacht} />
            </>
          )}
        </Tegel>
        <Tegel klapt naam="Stappen" label={`Stappen, ${maten(d.stappen, 'stappen')}`} onPress={naar('stappen')}>
          {(part) => (
            <>
              <View ref={part('getal', { size: 32 })} collapsable={false} style={{ alignSelf: 'flex-start' }}>
                <Getal w={maten(d.stappen, 'stappen')} />
              </View>
              <View style={{ height: 10, flexDirection: 'row' }}>
                <Balkje spoor deel={(d.stappen ?? 0) / (d.doel ?? 10000)} />
              </View>
            </>
          )}
        </Tegel>
      </Appear>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d, dag],
  )
  const onder = useMemo(
    () =>
      lijst.map((x, i) => (
        <Appear n={2 + i} key={x.id} style={{ borderRadius: radius.group, overflow: 'hidden', backgroundColor: color.white, boxShadow: shadow.card }}>
          <SportRij sport={x} sub={[isoVan(x.start) === dag ? duurTekst(x.duur) : dagTekst(isoVan(x.start)), tempoTekst(x)].filter(Boolean).join(', ')} />
        </Appear>
      )),
    [lijst, dag],
  )

  return (
    <Screen ground={color.polsslagGrond} fade={color.polsslagGrond} bar={BALK} sheets={<HorlogeBlad open={blad} dicht={() => zetBlad(false)} />}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: aboveBar(insets.bottom) + 10 }} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={false} colors={[color.polsslag]} onRefresh={() => void ververs(true).then(() => stand.get().fout && toast(`${FOUT[stand.get().fout!]}.`))} />}>
        <View style={{ paddingLeft: 8, paddingRight: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
            <Round label="Dag ervoor" icon="terug" size={20} box={48} ink={color.soft} onPress={() => blader(1)} />
            <Txt weight={550} color={color.soft} numberOfLines={1} accessibilityRole="header" accessibilityLabel={`${dagNaam(dag)} ${datumTekst(dag)}`} style={{ flexShrink: 1 }}>
              {dagNaam(dag).slice(0, 2)} {datumTekst(dag)}
            </Txt>
            {terug > 0 && <Round label="Dag erna" icon="door" size={20} box={48} ink={color.soft} onPress={() => blader(-1)} />}
          </View>
          <HorlogeKnop tekst={syncTekst(s.horloge)} label={`Horloge, gaf gegevens door: ${syncTekst(s.horloge)}`} onPress={() => zetBlad(true)} />
        </View>

        <View style={{ paddingLeft: KANT, paddingRight: 20, marginTop: 16, marginBottom: 14, minHeight: 92, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View accessible accessibilityLabel={punt ? `Hartslag ${gemiddeld ?? punt[1]}` : 'Geen hartslag'} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Teller size={84} v={punt ? (gemiddeld ?? punt[1]) : null} toon={(v) => nl(Math.round(v))} direct={m !== null} />
            <Hartje slagen={punt && m === null && !terug ? punt[1] : null} />
          </View>
          <View style={{ flexShrink: 1, alignItems: 'flex-end', paddingBottom: 8 }}>
            <Txt weight={550} numberOfLines={1} color={sport || slaapt ? color.polsslag : color.ink}>
              {wat}
            </Txt>
            <Txt color={color.soft} style={{ marginTop: 1 }}>
              {punt ? (gemiddeld ? 'hele dag' : klokMin(punt[0])) : terug ? 'Niet gedragen' : 'Nog geen hartslag'}
            </Txt>
          </View>
        </View>

        <HartLijn dag={dag} punten={hart} nacht={d.nacht} sporten={vanDag} m={m} stip={!terug} levend={!terug && m === null} breed={width} kies={zetM} />

        {s.fout === 'sleutel' && (
          <View style={{ marginHorizontal: EDGE, marginTop: 16, padding: 18, gap: 14, borderRadius: radius.group, backgroundColor: color.white, boxShadow: shadow.card }}>
            <Txt weight={550}>{FOUT.sleutel}. Je gegevens blijven staan, maar er komt niets nieuws bij.</Txt>
            <Pill wide label="Vernieuw sleutel" onPress={() => router.push('/koppel')} />
          </View>
        )}

        <View style={{ marginTop: 14, paddingHorizontal: EDGE, gap: 10 }}>
          {boven}
          <Appear n={1} style={{ flexDirection: 'row', gap: 10 }}>
            <Tegel klapt naam="Energie" label={`Energie, ${en ?? 'niet gemeten'}`} onPress={naar('energie')}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <Getal w={en === undefined ? '–' : nl(en)} />
                <Lijntje punten={delen(m === null ? energie : energie.filter((p) => p[0] <= m), 90).map((x) => x.map(([a, b]): XY => [(a / 1440) * 74, 27 - (b / 100) * 26]))} />
              </View>
            </Tegel>
            <Tegel klapt naam="In rust" label={`Hartslag in rust, ${maten(d.rust, 'rust')}`} onPress={naar('rust')}>
              {(part) => (
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                  <View ref={part('getal', { size: 32 })} collapsable={false}>
                    <Getal w={maten(d.rust, 'rust')} />
                  </View>
                  <View ref={part('lijn')} collapsable={false}>
                    <Lijntje punten={[rustLijn(reeksRust(dagen, dag))]} />
                  </View>
                </View>
              )}
            </Tegel>
          </Appear>
          {onder}
        </View>
      </ScrollView>
    </Screen>
  )
}

function rustLijn(r: (number | null)[]): XY[] {
  const p = r.flatMap((v, i): XY[] => (v === null ? [] : [[i, v]]))
  const w = p.map((x) => x[1])
  const [laag, hoog] = [Math.min(...w), Math.max(...w)]
  return p.map(([i, v]) => [1 + (i / 29) * 72, 25 - ((v - laag) / Math.max(4, hoog - laag)) * 22])
}

/** Hoe de nacht verdeeld was, van diep naar wakker. */
function Fasen({ nacht }: { nacht?: Nacht }) {
  const delen = nacht ? [nacht.diep, nacht.licht, nacht.droom, nacht.wakker].map((v) => v ?? 0) : []
  const som = delen.reduce((a, b) => a + b, 0)
  const kleuren = [color.polsslagDiep, color.polsslagMidden, color.polsslagZacht, color.polsslagWakker]
  let x = 0
  return (
    <View style={{ height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: color.polsslagPale }}>
      {som > 0 && (
        <Svg width="100%" height={10} viewBox="0 0 100 10" preserveAspectRatio="none">
          {delen.map((v, i) => {
            const w = (v / som) * 100
            x += w
            return <Rect key={i} x={x - w} y={0} width={Math.max(0, w - (i < 3 ? 1 : 0))} height={10} fill={kleuren[i]} />
          })}
        </Svg>
      )}
    </View>
  )
}
