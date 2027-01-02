import { useStore } from '@mini/shared/lib/store'
import { Group } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { Screen } from '@mini/shared/ui/Screen'
import { Title } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Balk } from '../components/Balk'
import { Regel } from '../components/Regel'
import { dagNaam, tijd, type CabaretKaart } from '../kaarten'
import { hartjes, toonKaart, useCabaret, vandaag } from '../stand'

export default function Bewaard() {
  const { top, bottom } = useSafeAreaInsets()
  const hart = useStore(hartjes)
  const nu = vandaag()
  const vers = new Map(useCabaret().map((k) => [k.id, k]))
  const uit = hart
    .filter((k): k is CabaretKaart => k.soort === 'cabaret')
    .map((k) => vers.get(k.id) ?? { ...k, avonden: k.avonden.filter((a) => a.start.slice(0, 10) >= nu) })
    .sort((a, b) => (a.avonden[0]?.start ?? '9').localeCompare(b.avonden[0]?.start ?? '9'))
  const films = hart.filter((k) => k.soort === 'trailer')
  const ga = (k: (typeof hart)[number]) => {
    toonKaart(k)
    router.dismissTo('/')
  }
  return (
    <Screen ground={color.doekGrond} fade={color.doekGrond} bar={<Balk op="/bewaard" />} toast={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: top + 16, paddingBottom: aboveBar(bottom), gap: 21 }}>
        <Title size={44} style={{ marginHorizontal: 4 }}>
          Bewaard
        </Title>
        {!hart.length && <EmptyCard title="Nog niets bewaard" text="Tik op het hartje bij een kaart. Dan vind je hem hier terug." />}
        {uit.length > 0 && (
          <View>
            <SectionHead title="Eropuit" count={uit.length} />
            <Group>
              {uit.map((k) => (
                <Regel key={k.id} kaart={k} sub={`${k.zaal}, ${k.stad}`} rechts={k.avonden[0] ? `${dagNaam(k.avonden[0].start, nu)}\n${tijd(k.avonden[0].start)}` : 'Geweest'} onPress={() => ga(k)} />
              ))}
            </Group>
          </View>
        )}
        {films.length > 0 && (
          <View>
            <SectionHead title="Trailers" count={films.length} />
            <Group>
              {films.map((k) => (
                <Regel key={k.id} kaart={k} sub={k.regel} onPress={() => ga(k)} />
              ))}
            </Group>
          </View>
        )}
      </ScrollView>
    </Screen>
  )
}
