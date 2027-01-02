import { openApp } from '@mini/shared/lib/apps'
import { useStore } from '@mini/shared/lib/store'
import { dismissToast } from '@mini/shared/lib/toast'
import { longDate, monthName, parseIso, shift } from '@mini/shared/todos/dates'
import { Group, Pill, Quiet, Round } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dagbeeld, hoofdletter, maandVan, opDag, periode, tel, uur, verder, weekNaam, weekVan, type Dagdeel, type Afspraak, type Stuk } from '../agenda/dag'
import { agendas, dag as dagStand, gelezen, kiesDag, leesfout, toegang, useAfspraken, useKeuze } from '../agenda/stand'
import { blad, eenDag, gaNaar, kiesAlles, kiesEenDag, maand, nieuw, open } from '../blad'
import { Bladen } from '../components/Bladen'
import { Maand } from '../components/Maand'
import { Rij, rijen } from '../components/Rijen'
import { TeDoen } from '../components/TeDoen'
import { GeefToegang, GoogleDeeltNiets, LezenMislukt } from '../components/Toegang'
import { useNu } from '../components/useNu'
import { Veeg } from '../components/Veeg'
import { Week } from '../components/Week'

export default function AgendaScherm() {
  const { vandaag, nu } = useNu()
  const gekozen = useStore(dagStand)
  const afspraken = useAfspraken()
  const mag = useStore(toegang)
  const klaar = useStore(gelezen)
  const fout = useStore(leesfout)
  const metGoogle = useStore(agendas).some((a) => a.groep === 'Google Agenda')
  const isMaand = useStore(maand)
  const een = useStore(eenDag)
  const keuze = useKeuze()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { start } = useLocalSearchParams<{ start?: string }>()
  const { claudeButton, claudeSheet } = useClaudeControl()
  const [eerderOpen, zetEerderOpen] = useState(false)

  // De lijst toont de hele week of maand, tot je een dag aantikt
  const hele = isMaand ? 'maand' : 'week'
  const dagen = isMaand ? maandVan(gekozen) : weekVan(gekozen)
  const metVandaag = dagen.includes(vandaag)
  const dag = !een && metVandaag ? vandaag : gekozen
  const waar = een ? dag : dagen[0]!
  const rol = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => {
    zetEerderOpen(false)
    // Een lange maand laat je niet halverwege de volgende beginnen
    rol.current?.scrollTo({ y: 0, animated: true })
  }, [waar, een, isMaand])

  const dicht = klaar && mag === 'ja' && !metGoogle
  const binnen = mag === 'ja' && klaar && !dicht
  const isVandaag = dag === vandaag
  const beeld = dagbeeld(opDag(afspraken, dag), dag, isVandaag ? nu : null)
  const { eerst, lijst, eerder } = beeld
  const alles = een ? null : periode(afspraken, dagen, vandaag, nu)
  const komend = alles ? alles.komend.map((d) => ({ ...d, stukken: d.stukken.filter((s) => s.a !== eerst?.a) })).filter((d) => d.stukken.length) : []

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
  /** Nog een tik op dezelfde dag brengt de hele week of maand terug. */
  const tik = (iso: string) => (een && iso === dag ? kiesAlles(iso) : kiesEenDag(iso))
  const vul = (om: number) => {
    dismissToast()
    nieuw(dag, om)
  }
  // De dag staat al in de titel, dus hier de datum; het jaar alleen als het een ander is
  const sub = isVandaag ? hoofdletter(longDate(vandaag)) : longDate(dag).replace(/^\S+ /, '') + (dag.slice(0, 4) === vandaag.slice(0, 4) ? '' : ` ${dag.slice(0, 4)}`)
  const leeg = !eerst && !lijst.length
  const aantal = alles ? tel(alles.komend) : 0
  const ander = !een && !metVandaag
  const titel = !ander ? beeld.titel : isMaand ? hoofdletter(monthName(parseIso(dag).getMonth())) : weekNaam(dag)
  const onder = !ander ? sub : aantal ? `${aantal} ${aantal === 1 ? 'afspraak' : 'afspraken'}` : 'Niets gepland'

  return (
    <Screen
      ground={color.agendaGrond}
      fade={color.agendaGrond}
      bar={
        binnen ? (
          <>
            <Round label={isMaand ? 'Toon de week' : 'Toon de maand'} icon={isMaand ? 'week' : 'maand'} style={{ width: 74 }} onPress={() => maand.set(!isMaand)} />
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
        <>
          <Bladen />
          {claudeSheet}
        </>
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
                  {een && <Quiet label={`Hele ${hele}`} ink={color.agendaInkt} onPress={() => kiesAlles(gekozen)} style={{ minHeight: 24 }} hitSlop={12} />}
                  {!metVandaag && <Quiet label="Naar vandaag" ink={color.agendaInkt} onPress={() => kiesAlles(vandaag)} style={{ minHeight: 24 }} hitSlop={12} />}
                </View>
              </View>
              <Round label="Zoeken" icon="zoek" size={22} box={50} fill={color.white} style={styles.rond} onPress={() => blad.set({ soort: 'zoek', woorden: '' })} />
              <Round label="Wat je ziet" icon="oog" size={23} box={50} fill={color.white} style={styles.rond} onPress={() => blad.set({ soort: 'bronnen' })} />
            </View>

            {isMaand ? (
              <Maand maand={gekozen} dag={een ? dag : null} vandaag={vandaag} aantal={(iso) => opDag(afspraken, iso).length} onKies={tik} onMaand={kiesAlles} />
            ) : (
              <Week week={gekozen} dag={een ? dag : null} vandaag={vandaag} nu={nu} afspraken={afspraken} onKies={tik} onWeek={kiesAlles} />
            )}

            {/* Het hele stuk onder de week, ook waar niets staat: veeg naar de volgende of vorige week, maand of dag */}
            <Veeg van={waar} onVeeg={(kant) => (een ? kiesDag(shift(dag, kant)) : kiesAlles(verder(gekozen, kant, hele, vandaag)))} style={[styles.dag, { paddingBottom: aboveBar(insets.bottom) + 20 }]}>
              {fout && <LezenMislukt oud />}
              {/* Andere weken en maanden hebben geen "nu", dus `eerst` is er alleen bij vandaag */}
              {eerst && <Eerst stuk={eerst} over={beeld.over} onOpen={() => naar(eerst)} />}
              {een && leeg && !fout && <EmptyCard title={isVandaag && eerder.length ? 'Verder niets' : 'Niets gepland'} text={isVandaag ? morgen(afspraken, shift(vandaag, 1)) : 'De hele dag is nog vrij.'} />}
              {!een && !fout && !eerst && !komend.length && <EmptyCard title={metVandaag && alles?.eerder.length ? 'Verder niets' : 'Niets gepland'} text={metVandaag ? `De rest van de ${hele} is vrij.` : `De hele ${hele} is nog vrij.`} />}
              {komend.map((d) => (
                <Dag key={d.dag} deel={d} kop={d.dag === vandaag ? (eerst ? 'Daarna' : 'Vandaag') : d.dag === shift(vandaag, 1) ? 'Morgen' : hoofdletter(longDate(d.dag))} onOpen={naar} />
              ))}
              {een && lijst.length > 0 && (
                <View>
                  {eerst && <SectionHead title="Daarna" ink={color.agendaInkt} />}
                  <Group>{rijen(lijst, naar, vul)}</Group>
                </View>
              )}
              {(keuze.taken ?? true) && <TeDoen van={waar} tot={een ? dag : dagen.at(-1)!} vandaag={vandaag} />}
              {!!alles?.eerder.length && (
                <View style={{ gap: eerderOpen ? 12 : 0 }}>
                  <SectionHead title={`Eerder deze ${hele}`} count={tel(alles.eerder)} ink={color.agendaInkt} open={eerderOpen} onToggle={() => zetEerderOpen(!eerderOpen)} />
                  {eerderOpen && alles.eerder.map((d) => <Dag key={d.dag} deel={d} kop={d.dag === vandaag ? 'Vandaag' : hoofdletter(longDate(d.dag))} voorbij onOpen={naar} />)}
                </View>
              )}
              {een && eerder.length > 0 && (
                <View>
                  <SectionHead title="Eerder vandaag" count={eerder.length} ink={color.agendaInkt} open={eerderOpen} onToggle={() => zetEerderOpen(!eerderOpen)} />
                  {eerderOpen && (
                    <Group>
                      {eerder.map((s) => (
                        <Rij key={s.a.sleutel} stuk={s} voorbij onOpen={() => naar(s)} />
                      ))}
                    </Group>
                  )}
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

function morgen(afspraken: Afspraak[], iso: string) {
  const eerste = opDag(afspraken, iso).find((s) => !s.heel && !s.a.vrij)
  return eerste ? `Morgen begint om ${uur(eerste.van)} met ${eerste.a.titel}.` : 'Morgen is ook nog vrij.'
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

/** Wat er nu is of eraan komt. */
function Eerst({ stuk, over, onOpen }: { stuk: Stuk; over: string; onOpen: () => void }) {
  const { a } = stuk
  const heen = a.gesprek ? 'Doe mee' : a.plek ? 'Route' : null
  return (
    <View style={styles.eerst}>
      <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => pressed && { opacity: 0.7 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt size={15} weight={550}>
            {over}
          </Txt>
          <Txt size={15} weight={550}>
            {uur(stuk.van)} tot {uur(stuk.tot)}
          </Txt>
        </View>
        <Title style={{ marginTop: 12 }}>{a.titel}</Title>
      </Pressable>
      <View style={styles.eerstOnder}>
        <Txt size={16} numberOfLines={2} style={{ flex: 1 }}>
          {a.gesprek ? 'Online' : a.plek || (a.agenda.hoofd ? '' : a.agenda.naam)}
        </Txt>
        {a.uitnodiging && !a.antwoord ? (
          <Pill label="Kom je?" fill={color.glass} ink={color.ink} onPress={onOpen} style={styles.knop} />
        ) : (
          heen && <Pill label={heen} icon={a.gesprek ? undefined : 'plek'} fill={color.glass} ink={color.ink} onPress={() => gaNaar(a)} style={styles.knop} />
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  dag: { flexGrow: 1, gap: 21 },
  kop: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingLeft: 4 },
  onder: { marginTop: 7, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 },
  rond: { boxShadow: shadow.card, marginTop: -5 },
  eerst: { borderRadius: radius.card, backgroundColor: color.agenda, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 18 },
  eerstOnder: { minHeight: 48, marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  knop: { flexGrow: 0, flexBasis: 'auto', height: 48 },
})
