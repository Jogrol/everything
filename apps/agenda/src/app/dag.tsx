import { openApp } from '@mini/shared/lib/apps'
import { useStore } from '@mini/shared/lib/store'
import { dismissToast } from '@mini/shared/lib/toast'
import { longDate, monthName, parseIso, shift } from '@mini/shared/todos/dates'
import { BarRound } from '@mini/shared/ui/Bar'
import { Group, Pill, Quiet, Round } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { Arrive, PullScroll, Shared, useOpening } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius } from '@mini/shared/ui/theme'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedRef } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dagbeeld, opDag, uur, type Afspraak, type Stuk } from '../agenda/dag'
import { dag as dagStand, kiesDag, leesfout, useAfspraken, useKeuze } from '../agenda/stand'
import { eenDag, maand, nieuw, open } from '../blad'
import { Blok } from '../components/Blok'
import { Eerst } from '../components/Eerst'
import { Gat, Rij } from '../components/Rijen'
import { TeDoen } from '../components/TeDoen'
import { LezenMislukt } from '../components/Toegang'
import { useNu } from '../components/useNu'
import { Veeg } from '../components/Veeg'

/** Eén dag, opengeklapt uit de week of maand: het getal is de kop en de streepjes zijn de afspraken. */
export default function DagScherm() {
  const { vandaag, nu } = useNu()
  const dag = useStore(dagStand)
  const afspraken = useAfspraken()
  const fout = useStore(leesfout)
  const keuze = useKeuze()
  const hele = useStore(maand) ? 'maand' : 'week'
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [eerderOpen, zetEerderOpen] = useState(false)
  const [geopend] = useState(dag)
  const { close, opening } = useOpening(
    () => {
      if (router.canGoBack()) router.back()
      else router.replace('/')
      eenDag.set(false)
    },
    { same: dag === geopend },
  )
  const rol = useAnimatedRef<Animated.ScrollView>()
  // Claude of een melding kan ook de hele week weer tonen
  const een = useStore(eenDag)
  useEffect(() => {
    if (!een) close()
  }, [een, close])
  useEffect(() => {
    zetEerderOpen(false)
    rol.current?.scrollTo({ y: 0, animated: false })
  }, [dag, rol])

  const isVandaag = dag === vandaag
  const { titel, eerst, over, lijst, eerder } = dagbeeld(opDag(afspraken, dag), dag, isVandaag ? nu : null)
  const d = parseIso(dag)
  const jaar = dag.slice(0, 4) === vandaag.slice(0, 4) ? '' : ` ${dag.slice(0, 4)}`
  const naar = (s: Stuk) => {
    dismissToast()
    void open(s.a)
  }
  const vul = (om?: number) => {
    dismissToast()
    nieuw(dag, om)
  }

  return (
    <Screen
      opening={opening}
      ground={color.agendaGrond}
      fade={color.agendaGrond}
      bar={
        <>
          <BarRound place="links" label={`Terug naar de hele ${hele}`} icon="neer" style={{ width: 74 }} onPress={close} />
          <Pill label="Toevoegen" icon="plus" onPress={() => vul()} />
          <Round label="Open Taken" icon="taak" ink={color.taken} style={{ width: 74 }} onPress={() => openApp('taken')} />
        </>
      }
    >
      <PullScroll ref={rol} contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: EDGE, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <Veeg van={dag} onVeeg={(kant) => kiesDag(shift(dag, kant))} style={{ flexGrow: 1, gap: 21, paddingBottom: aboveBar(insets.bottom) + 20 }}>
          <View style={styles.kop} accessible accessibilityRole="header" accessibilityLabel={longDate(dag)}>
            <Shared name="getal" size={KOP}>
              <Title size={KOP}>{d.getDate()}</Title>
            </Shared>
            <Arrive n={5} style={styles.naast}>
              <Title size={30}>{titel}</Title>
              <Txt size={16} color={color.soft} style={{ marginTop: 4 }}>
                {isVandaag ? longDate(dag).replace(/ .*/, '') + ', ' : ''}
                {monthName(d.getMonth())}
                {jaar}
              </Txt>
            </Arrive>
            {!isVandaag && (
              <Arrive style={{ marginLeft: 'auto' }}>
                <Quiet label="Vandaag" ink={color.agendaInkt} onPress={() => kiesDag(vandaag)} />
              </Arrive>
            )}
          </View>
          {fout && <LezenMislukt oud />}
          {eerst && <Eerst stuk={eerst} over={over} groeit onOpen={() => naar(eerst)} />}
          {!eerst && !lijst.length && !fout && (
            <Arrive>
              <EmptyCard title={isVandaag && eerder.length ? 'Verder niets' : 'Niets gepland'} text={isVandaag ? morgen(afspraken, shift(vandaag, 1)) : 'De hele dag is nog vrij.'} />
            </Arrive>
          )}
          {lijst.length > 0 && (
            <View style={{ gap: 6 }}>
              {eerst && (
                <Arrive>
                  <SectionHead title="Daarna" ink={color.agendaInkt} />
                </Arrive>
              )}
              {lijst.map((r, n) =>
                'stuk' in r ? (
                  <Blok key={r.stuk.a.sleutel} sleutel={r.stuk.a.sleutel} n={n} kleur={color.white} rond={radius.group}>
                    <Rij stuk={r.stuk} onOpen={() => naar(r.stuk)} />
                  </Blok>
                ) : (
                  <Arrive key={`gat-${r.om}`} n={n}>
                    <Gat {...r} onVul={() => vul(r.om)} />
                  </Arrive>
                ),
              )}
            </View>
          )}
          <Arrive n={3} style={{ gap: 21 }}>
            {(keuze.taken ?? true) && <TeDoen van={dag} tot={dag} vandaag={vandaag} />}
            {eerder.length > 0 && (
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
          </Arrive>
        </Veeg>
      </PullScroll>
    </Screen>
  )
}

function morgen(afspraken: Afspraak[], iso: string) {
  const eerste = opDag(afspraken, iso).find((s) => !s.heel && !s.a.vrij)
  return eerste ? `Morgen begint om ${uur(eerste.van)} met ${eerste.a.titel}.` : 'Morgen is ook nog vrij.'
}

const KOP = 84
const styles = StyleSheet.create({
  kop: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 4 },
  naast: { flexShrink: 1 },
})
