import { useStore } from '@mini/shared/lib/store'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Melding, naarSpotify, Rond, Wachten } from '../../components/Basis'
import { usePalet } from '../../components/kleur'
import { AlbumTegel, NummerRij } from '../../components/Rijen'
import { Vlak } from '../../components/Vlak'
import { uitleg } from '../../spotify/api'
import { favorieten, haalArtiest, useHaal } from '../../spotify/bieb'
import { leg, losPlaat, nummerNu, useSpeler } from '../../spotify/speler'

export default function ArtiestScherm() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const k = usePalet()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const nu = nummerNu(useSpeler())
  const { data, fout, opnieuw } = useHaal(id, () => haalArtiest(id))
  const mijn = (useStore(favorieten) ?? []).filter((n) => n.artiestId === id)
  const kolommen = Math.max(2, Math.floor((width - 24) / 200))
  const tegel = Math.floor((width - 40 - 16 * (kolommen - 1)) / kolommen)
  return (
    <Vlak>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: aboveBar(insets.bottom) + 10, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Rond naam="terug" label="Terug" teken={23} doe={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <Rond naam="spotify" label="Open in Spotify" teken={26} vlak="transparent" doe={() => naarSpotify(`spotify:artist:${id}`)} />
        </View>
        {data && (
          <Title size={38} color={k.ink} style={{ marginTop: 24, marginBottom: 24 }}>
            {data.naam}
          </Title>
        )}
        {data && !data.albums.length && <Melding tekst="Geen albums gevonden in Spotify." />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 22 }}>
          {data?.albums.map((a) => (
            <AlbumTegel key={a.id} a={a} breed={tegel} sub={a.jaar} />
          ))}
        </View>
        {!data && (fout ? <Melding tekst={uitleg(fout)} knop="Probeer opnieuw" doe={opnieuw} /> : <Wachten />)}
        {data && !!mijn.length && (
          <>
            <Txt size={15} weight={550} color={k.sub} accessibilityRole="header" style={{ marginTop: 32, marginBottom: 6 }}>
              In je favorieten
            </Txt>
            {mijn.map((n) => (
              <NummerRij
                key={n.uri}
                n={n}
                aan={nu?.uri === n.uri}
                speel={() => {
                  router.push('/draaitafel')
                  void leg(losPlaat(n))
                }}
              />
            ))}
          </>
        )}
      </ScrollView>
    </Vlak>
  )
}
