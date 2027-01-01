import { EmptyCard } from '@mini/shared/ui/Cards'
import { Group } from '@mini/shared/ui/Buttons'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Balk } from '../components/Balk'
import { Groei } from '../components/Beweeg'
import { Teller, KANT, kiesKleur } from '../components/Basis'
import { SportRij } from '../components/SportRij'
import { datumTekst, isoVan } from '../garmin/datum'
import { useSporten, useStand } from '../garmin/opslag'
import { dagTekst, duurTekst, nl, tempoTekst } from '../reken/tekst'
import { hoofdsport, weken } from '../reken/weken'

const HOOG = 100

export default function Sporten() {
  const sporten = useSporten()
  const { oud } = useStand()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const [i, zetI] = useState(0)
  const sport = useMemo(() => hoofdsport(sporten), [sporten])
  const W = useMemo(() => weken(sporten, sport), [sporten, sport])
  const { week } = useLocalSearchParams<{ week?: string }>()
  useEffect(() => {
    const k = W.findIndex((x) => x.id === week)
    if (k >= 0) zetI(k)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week])
  const top = Math.max(1, ...W.map((w) => w.km))
  const w = W[i] ?? W[0]!
  const breed = (width - 2 * KANT + 6) / 9

  return (
    <Screen ground={color.polsslagGrond} fade={color.polsslagGrond} bar={<Balk nu="/sporten" />}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: aboveBar(insets.bottom) + 10 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: KANT }}>
          <Txt weight={550} color={color.soft}>
            {i === 0 ? 'Deze week' : `Week ${w.nr}, vanaf ${datumTekst(w.id)}`}
          </Txt>
          <View style={{ marginTop: 10 }}>
            <Teller v={w.km} toon={(km) => nl(km, w.km ? 1 : 0)} e={sport && sport !== 'Hardlopen' ? `km ${sport.toLowerCase()}` : 'km'} />
          </View>
        </View>
        <FlatList
          horizontal
          inverted
          data={W}
          keyExtractor={(x) => x.id}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={12}
          getItemLayout={(_, k) => ({ length: breed, offset: breed * k, index: k })}
          extraData={`${i} ${top}`}
          contentContainerStyle={{ paddingHorizontal: KANT - 3 }}
          style={{ marginTop: 20, marginBottom: 22, height: HOOG + 32, flexGrow: 0 }}
          renderItem={({ item, index }) => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: index === i }} accessibilityLabel={`Week ${item.nr}, ${nl(item.km, 1)} kilometer`} onPress={() => zetI(index)} style={{ width: breed, height: HOOG + 32, paddingHorizontal: 3, justifyContent: 'flex-end', gap: 7 }}>
              <Groei richting="height" naar={Math.max(4, (item.km / top) * HOOG)} wacht={Math.max(0, 8 - index) * 35} style={{ borderRadius: 8, backgroundColor: kiesKleur(index === i) }} />
              <Txt size={14} weight={index === i ? 550 : 400} color={index === i ? color.ink : color.faint} maxFontSizeMultiplier={1.15} style={{ textAlign: 'center' }}>
                {item.nr}
              </Txt>
            </Pressable>
          )}
        />
        {sporten.length === 0 ? (
          <View style={{ paddingHorizontal: EDGE }}>
            <EmptyCard title="Nog geen sport" text={oud?.klaar ? 'Start een activiteit op je horloge. Die staat hier zodra je horloge hem doorgeeft.' : 'Je geschiedenis komt nog binnen.'} />
          </View>
        ) : w.lijst.length === 0 ? (
          <Title accessibilityRole="text" size={24} style={{ marginHorizontal: KANT, marginTop: 14 }}>
            {i === 0 ? 'Nog niets deze week' : 'Rustweek'}
          </Title>
        ) : (
          <Group style={{ marginHorizontal: EDGE }}>
            {w.lijst.map((s) => (
              <SportRij key={s.id} sport={s} sub={[dagTekst(isoVan(s.start)), s.afstand ? duurTekst(s.duur) : tempoTekst(s)].filter(Boolean).join(', ')} />
            ))}
          </Group>
        )}
      </ScrollView>
    </Screen>
  )
}
