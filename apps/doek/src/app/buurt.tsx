import { useStore } from '@mini/shared/lib/store'
import { Chip, Group, Segment } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { Quiet } from '@mini/shared/ui/Buttons'
import { Screen } from '@mini/shared/ui/Screen'
import { Title } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { buurt, STEDEN, zetBuurt } from '../buurt'
import { Balk } from '../components/Balk'
import { Plattegrond } from '../components/Plattegrond'
import { Regel } from '../components/Regel'
import { dagNaam, inDeStad, PERIODES, SOORT, tijd } from '../kaarten'
import { bezig, toonKaart, useAvonden, vandaag } from '../stand'

const SOORTEN = [
  ['alles', 'Alles'],
  ['cabaret', 'Cabaret'],
  ['concert', 'Concerten'],
] as const

export default function Buurt() {
  const { top, bottom } = useSafeAreaInsets()
  const { stad, periode, zaal, soort } = useStore(buurt)
  const haalt = useStore(bezig)
  const nu = vandaag()
  const alles = inDeStad(useAvonden(), stad, periode, nu).filter((r) => soort === 'alles' || r.kaart.soort === soort)
  const regels = zaal ? alles.filter((r) => r.kaart.zaal === zaal) : alles
  const perZaal: Record<string, number> = {}
  for (const r of alles) perZaal[r.kaart.zaal] = (perZaal[r.kaart.zaal] ?? 0) + 1
  return (
    <Screen ground={color.doekGrond} fade={color.doekGrond} bar={<Balk op="/buurt" />} toast={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: top + 16, paddingBottom: aboveBar(bottom), gap: 17 }}>
        <Title size={44} style={{ marginHorizontal: 4 }}>
          {stad}
        </Title>
        <Segment options={STEDEN.map((s) => [s, s] as const)} value={stad} onChange={(s) => zetBuurt({ stad: s, zaal: null })} tall />
        {stad === 'Den Bosch' && <Plattegrond aantal={perZaal} zaal={zaal} onZaal={(z) => zetBuurt({ zaal: z === zaal ? null : z })} />}
        <Segment options={SOORTEN} value={soort} onChange={(s) => zetBuurt({ soort: s, zaal: null })} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -EDGE }} contentContainerStyle={{ paddingHorizontal: EDGE, paddingVertical: 2, gap: 8 }}>
          {PERIODES.map(([id, naam]) => (
            <Chip key={id} label={naam} on={id === periode} fill={color.ink} hitSlop={4} onPress={() => zetBuurt({ periode: id })} />
          ))}
        </ScrollView>
        <View>
          <SectionHead title={zaal ?? (soort === 'alles' ? 'Alles op datum' : SOORTEN.find(([s]) => s === soort)![1])} count={regels.length}>
            {zaal && <Quiet label="Toon alles" ink={color.doekInkt} onPress={() => zetBuurt({ zaal: null })} />}
          </SectionHead>
          {regels.length ? (
            <Group>
              {regels.map(({ kaart, avonden }) => (
                <Regel
                  key={kaart.id}
                  kaart={kaart}
                  sub={`${soort !== 'alles' ? '' : `${SOORT[kaart.soort]}, `}${kaart.zaal}${avonden.length > 1 ? `, nog ${avonden.length - 1} keer` : ''}`}
                  rechts={`${dagNaam(avonden[0]!.start, nu)}\n${tijd(avonden[0]!.start)}`}
                  onPress={() => {
                    toonKaart(kaart)
                    router.dismissTo('/')
                  }}
                />
              ))}
            </Group>
          ) : (
            <EmptyCard title={haalt ? 'Even ophalen' : 'Dan speelt er niets'} text={haalt ? 'De agenda’s van de zalen komen eraan.' : 'Kies een langere periode of een andere stad.'} />
          )}
        </View>
      </ScrollView>
    </Screen>
  )
}
