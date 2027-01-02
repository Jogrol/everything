import { openApp } from '@mini/shared/lib/apps'
import { useStore } from '@mini/shared/lib/store'
import { dismissToast } from '@mini/shared/lib/toast'
import { longDate, monthName, parseIso, shift } from '@mini/shared/todos/dates'
import { BarRound } from '@mini/shared/ui/Bar'
import { Group, Pill, Quiet, Round } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, shadow } from '@mini/shared/ui/theme'
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dagbeeld, hoofdletter, maandVan, opDag, periode, tel, verder, weekNaam, weekVan, type Dagdeel, type Stuk } from '../agenda/dag'
import { agendas, dag as dagStand, gelezen, kiesDag, leesfout, toegang, useAfspraken, useKeuze } from '../agenda/stand'
import { blad, eenDag, kiesAlles, kiesEenDag, maand, nieuw, open } from '../blad'
import { Eerst } from '../components/Eerst'
import { Maand } from '../components/Maand'
import { Rij } from '../components/Rijen'
import { TeDoen } from '../components/TeDoen'
import { GeefToegang, GoogleDeeltNiets, LezenMislukt } from '../components/Toegang'
import { useNu } from '../components/useNu'
import { Veeg } from '../components/Veeg'
import { Week } from '../components/Week'

export default function AgendaScherm() {
  const router = useRouter()
  const { vandaag, nu } = useNu()
  const gekozen = useStore(dagStand)
  const afspraken = useAfspraken()
  const mag = useStore(toegang)
  const klaar = useStore(gelezen)
  const fout = useStore(leesfout)
  const metGoogle = useStore(agendas).some((a) => a.groep === 'Google Agenda')
  const isMaand = useStore(maand)
  const een = useStore(eenDag)
  const pad = usePathname()
  // De widget en het snelmenu leggen een nieuwe week boven een open dag. Dan terug naar de eerste, zonder dag
  const [dubbel] = useState(() => router.canGoBack())
  useEffect(() => {
    if (!dubbel) return
    eenDag.set(false)
    router.dismissAll()
  }, [dubbel, router])
  // Een dag klapt open als eigen scherm, of je hem nu aantikt of dat Claude hem kiest
  useEffect(() => {
    if (een && !dubbel && pad !== '/dag') router.push('/dag')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [een])
  const keuze = useKeuze()
  const insets = useSafeAreaInsets()
  const { start } = useLocalSearchParams<{ start?: string }>()
  const { claudeButton, claudeSheet } = useClaudeControl()
  const [eerderOpen, zetEerderOpen] = useState(false)

  // De lijst toont de hele week of maand
  const hele = isMaand ? 'maand' : 'week'
  const dagen = isMaand ? maandVan(gekozen) : weekVan(gekozen)
  const metVandaag = dagen.includes(vandaag)
  const dag = metVandaag ? vandaag : gekozen
  const waar = dagen[0]!
  const rol = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => {
    zetEerderOpen(false)
    // Een lange maand laat je niet halverwege de volgende beginnen
    rol.current?.scrollTo({ y: 0, animated: true })
  }, [waar, isMaand])

  const dicht = klaar && mag === 'ja' && !metGoogle
  const binnen = mag === 'ja' && klaar && !dicht
  const isVandaag = dag === vandaag
  const beeld = dagbeeld(opDag(afspraken, dag), dag, isVandaag ? nu : null)
  const { eerst } = beeld
  const alles = periode(afspraken, dagen, vandaag, nu)
  const komend = alles.komend.map((d) => ({ ...d, stukken: d.stukken.filter((s) => s.a !== eerst?.a) })).filter((d) => d.stukken.length)

  // Om middernacht schuift "vandaag" mee
  const [was, zetWas] = useState(vandaag)
  useEffect(() => {
    if (was === vandaag) return
    zetWas(vandaag)
    if (dagStand.get() === was) kiesDag(vandaag)
  }, [vandaag, was])

  // Vanuit het snelmenu of de widget op het beginscherm
  useEffect(() => {
    if (!start || !binnen) return
    router.setParams({ start: undefined })
    if (start === 'toevoegen') nieuw(vandaag)
    if (start === 'zoeken') blad.set({ soort: 'zoek', woorden: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, binnen])

  const naar = (s: Stuk) => {
    dismissToast()
    void open(s.a)
  }
  const aantal = tel(alles.komend)
  const titel = metVandaag ? beeld.titel : isMaand ? hoofdletter(monthName(parseIso(dag).getMonth())) : weekNaam(dag)
  const onder = metVandaag ? hoofdletter(longDate(vandaag)) : aantal ? `${aantal} ${aantal === 1 ? 'afspraak' : 'afspraken'}` : 'Niets gepland'

  return (
    <Screen
      ground={color.agendaGrond}
      fade={color.agendaGrond}
      bar={
        binnen ? (
          <>
            <BarRound place="links" label={isMaand ? 'Toon de week' : 'Toon de maand'} icon={isMaand ? 'week' : 'maand'} style={{ width: 74 }} onPress={() => maand.set(!isMaand)} />
            <Pill
              label="Toevoegen"
              icon="plus"
              onPress={() => {
                dismissToast()
                nieuw(dag)
              }}
            />
            <Round label="Open Taken" icon="taak" ink={color.taken} style={{ width: 74 }} onPress={() => openApp('taken')} />
          </>
        ) : undefined
      }
      sheets={
        claudeSheet
      }
    >
      <ScrollView ref={rol} contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: EDGE, gap: 21, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        {(mag === 'nee' || mag === 'nooit') && <GeefToegang nooit={mag === 'nooit'} />}
        {dicht && (
          <>
            <Title size={38} style={{ marginHorizontal: 4 }}>
              Agenda
            </Title>
            <GoogleDeeltNiets />
          </>
        )}
        {fout && !klaar && (
          <>
            <Title size={38} style={{ marginHorizontal: 4 }}>
              Agenda
            </Title>
            <LezenMislukt oud={false} />
          </>
        )}
        {binnen && (
          <>
            <View style={styles.kop}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Title size={38}>{titel}</Title>
                <View style={styles.onder}>
                  <Txt size={16} color={color.soft}>
                    {onder}
                  </Txt>
                  {!metVandaag && <Quiet label="Naar vandaag" ink={color.agendaInkt} onPress={() => kiesAlles(vandaag)} style={{ minHeight: 24 }} hitSlop={12} />}
                </View>
              </View>
              <Round label="Zoeken" icon="zoek" size={22} box={50} fill={color.white} style={styles.rond} onPress={() => blad.set({ soort: 'zoek', woorden: '' })} />
              <Round label="Wat je ziet" icon="oog" size={23} box={50} fill={color.white} style={styles.rond} onPress={() => blad.set({ soort: 'bronnen' })} />
            </View>

            {isMaand ? (
              <Maand maand={gekozen} vandaag={vandaag} aantal={(iso) => opDag(afspraken, iso).length} onKies={kiesEenDag} onMaand={kiesAlles} />
            ) : (
              <Week week={gekozen} vandaag={vandaag} nu={nu} afspraken={afspraken} onKies={kiesEenDag} onWeek={kiesAlles} />
            )}

            {/* Het hele stuk onder de week, ook waar niets staat: veeg naar de volgende of vorige week, maand of dag */}
            <Veeg van={waar} onVeeg={(kant) => kiesAlles(verder(gekozen, kant, hele, vandaag))} style={[styles.dag, { paddingBottom: aboveBar(insets.bottom) + 20 }]}>
              {fout && <LezenMislukt oud />}
              {/* Andere weken en maanden hebben geen "nu", dus `eerst` is er alleen bij vandaag */}
              {eerst && <Eerst stuk={eerst} over={beeld.over} onOpen={() => naar(eerst)} />}
              {!fout && !eerst && !komend.length && <EmptyCard title={metVandaag && alles.eerder.length ? 'Verder niets' : 'Niets gepland'} text={metVandaag ? `De rest van de ${hele} is vrij.` : `De hele ${hele} is nog vrij.`} />}
              {komend.map((d) => (
                <Dag key={d.dag} deel={d} kop={d.dag === vandaag ? (eerst ? 'Daarna' : 'Vandaag') : d.dag === shift(vandaag, 1) ? 'Morgen' : hoofdletter(longDate(d.dag))} onOpen={naar} />
              ))}
              {(keuze.taken ?? true) && <TeDoen van={waar} tot={dagen.at(-1)!} vandaag={vandaag} />}
              {!!alles.eerder.length && (
                <View style={{ gap: eerderOpen ? 12 : 0 }}>
                  <SectionHead title={`Eerder deze ${hele}`} count={tel(alles.eerder)} ink={color.agendaInkt} open={eerderOpen} onToggle={() => zetEerderOpen(!eerderOpen)} />
                  {eerderOpen && alles.eerder.map((d) => <Dag key={d.dag} deel={d} kop={d.dag === vandaag ? 'Vandaag' : hoofdletter(longDate(d.dag))} voorbij onOpen={naar} />)}
                </View>
              )}
              {claudeButton}
            </Veeg>
          </>
        )}
      </ScrollView>
    </Screen>
  )
}

/** Eén dag in de lijst van een week of maand. */
function Dag({ deel, kop, voorbij, onOpen }: { deel: Dagdeel; kop: string; voorbij?: boolean; onOpen: (s: Stuk) => void }) {
  return (
    <View>
      <SectionHead title={kop} ink={voorbij ? undefined : color.agendaInkt} />
      <Group>
        {deel.stukken.map((s) => (
          <Rij key={s.a.sleutel} stuk={s} voorbij={voorbij} eenKeer onOpen={() => onOpen(s)} />
        ))}
      </Group>
    </View>
  )
}

const styles = StyleSheet.create({
  dag: { flexGrow: 1, gap: 21 },
  kop: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingLeft: 4 },
  onder: { marginTop: 7, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 },
  rond: { boxShadow: shadow.card, marginTop: -5 },
})
