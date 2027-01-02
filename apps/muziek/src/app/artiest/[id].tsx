import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { Round } from '@mini/shared/ui/Buttons'
import { SectionHead } from '@mini/shared/ui/Cards'
import { Title } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Melding, naarSpotify, Wachten } from '../../components/Basis'
import { AlbumTegel, NummerRij } from '../../components/Rijen'
import { Vlak } from '../../components/Vlak'
import { uitleg } from '../../spotify/api'
import { favorieten, haalArtiest, useHaal } from '../../spotify/bieb'
import { leg, losPlaat, nummerNu, useSpeler } from '../../spotify/speler'
import type { Nummer } from '../../spotify/vormen'

export default function ArtiestScherm() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const k = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const nu = nummerNu(useSpeler())
  const { data, fout, opnieuw } = useHaal(id, () => haalArtiest(id))
  const mijn = (useStore(favorieten) ?? []).filter((n) => n.artiestId === id)
  const speel = useStable((n: Nummer) => {
    router.push('/draaitafel')
    void leg(losPlaat(n))
  })
  const kolommen = Math.max(2, Math.floor((width - 24) / 200))
  const tegel = Math.floor((width - 40 - 16 * (kolommen - 1)) / kolommen)
  return (
    <Vlak>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: aboveBar(insets.bottom) + 10, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Round icon="terug" label="Terug" box={48} size={23} fill={k.pale} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <Round icon="spotify" label="Open in Spotify" box={48} size={26} onPress={() => naarSpotify(`spotify:artist:${id}`)} />
        </View>
        {data && (
          <Title size={38} style={{ marginTop: 24, marginBottom: 24 }}>
            {data.naam}
          </Title>
        )}
        {data && !data.albums.length && <Melding kop="Geen albums" tekst="Spotify heeft van deze artiest geen albums." />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 22 }}>
          {data?.albums.map((a) => (
            <AlbumTegel key={a.id} a={a} breed={tegel} sub={a.jaar} />
          ))}
        </View>
        {!data && (fout ? <Melding kop="Dit laadt niet" tekst={uitleg(fout)} knop="Probeer opnieuw" doe={opnieuw} /> : <Wachten />)}
        {data && !!mijn.length && (
          <>
            <View style={{ marginTop: 32 }}>
              <SectionHead title="In je favorieten" />
            </View>
            {mijn.map((n) => (
              <NummerRij
                key={n.uri}
                n={n}
                aan={nu?.uri === n.uri}
                speel={speel}
              />
            ))}
          </>
        )}
      </ScrollView>
    </Vlak>
  )
}
