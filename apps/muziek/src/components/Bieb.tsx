import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { Round, Segment } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { useSwap } from '@mini/shared/ui/motion'
import { Txt } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { useMemo, useState, type ReactElement } from 'react'
import { FlatList, Pressable, RefreshControl, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTint } from '../muziek/tinten'
import { uitleg } from '../spotify/api'
import { albums as albumStore, alleArtiesten, FAVORIETEN, favorieten, gevolgd, laadBieb, laadFout, lijsten as lijstStore, MAX_FAVORIETEN } from '../spotify/bieb'
import { favorietenPlaat, leg, nummerNu, useSpeler } from '../spotify/speler'
import type { Nummer } from '../spotify/vormen'
import { Melding, styles, Wachten } from './Basis'
import { toon } from './bladStand'
import { AlbumTegel, LijstRij, NummerRij } from './Rijen'
import { TABS, tabStand } from './tabStand'
import { Vlak } from './Vlak'
import { useVoet } from './Voet'

/** Kop en uitleg als er niets staat. */
type Niets = [kop: string, tekst?: string]
/** Je muziek uit Spotify, gewoon op een rij. Een tik vanaf de platenbak. */
export function Bieb() {
  const k = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const tab = useStore(tabStand)
  const [ververst, zetVerverst] = useState(false)
  const lijsten = useStore(lijstStore)
  const albums = useStore(albumStore)
  const volg = useStore(gevolgd)
  const fav = useStore(favorieten)
  const fout = useStore(laadFout)
  const s = useSpeler()
  const nu = nummerNu(s)
  const tint = useTint(nu?.hoesKlein ?? null)
  const artiesten = useMemo(() => volg && albums && alleArtiesten(volg, albums), [volg, albums])
  const kolommen = Math.max(2, Math.floor((width - 24) / 200))
  const wissel = useSwap(tab)
  const tegel = Math.floor((width - 40 - 16 * (kolommen - 1)) / kolommen)

  const kop = (
    <View style={{ paddingBottom: tab === 'albums' ? 22 : 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <Round icon="terug" label="Terug" box={48} size={23} fill={k.pale} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Round icon="zoek" label="Zoek muziek" box={48} size={24} fill={k.pale} onPress={() => router.push('/zoek')} />
      </View>
      <Segment tabs tall uneven options={TABS} value={tab} onChange={tabStand.set} />
    </View>
  )
  const { voet, claudeSheet } = useVoet(
    tab === 'nummers' && fav?.length === MAX_FAVORIETEN && (
      <Txt size={15} color={k.soft} style={{ marginBottom: 8 }}>
        Dit zijn je nieuwste {MAX_FAVORIETEN}.
      </Txt>
    ),
  )
  const leeg = (er: unknown[] | null, [kop, tekst]: Niets) => (er ? <Melding kop={kop} tekst={tekst} /> : fout ? <Melding kop="Je muziek laadt niet" tekst={uitleg(fout)} knop="Probeer opnieuw" doe={() => void laadBieb(true)} /> : <Wachten />)

  // Eén lijst voor alle vier, zodat de kop blijft staan en het vlakje onder de gekozen naam kan schuiven
  function rij<T>(data: T[] | null, sleutel: (x: T) => string, teken: (x: T, i: number) => ReactElement, niets: Niets) {
    return (
      <FlatList
        data={data ?? []}
        keyExtractor={(x) => `${tab}-${sleutel(x)}`}
        renderItem={({ item, index }) => <Animated.View style={wissel}>{teken(item, index)}</Animated.View>}
        ListHeaderComponent={kop}
        ListFooterComponent={voet}
        ListEmptyComponent={<Animated.View style={wissel}>{leeg(data, niets)}</Animated.View>}
        contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: aboveBar(insets.bottom), paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={ververst} onRefresh={() => (zetVerverst(true), void laadBieb(true).finally(() => zetVerverst(false)))} progressViewOffset={insets.top} />}
      />
    )
  }

  const speel = useStable((_: Nummer, i: number) => {
    router.push('/draaitafel')
    void leg(favorietenPlaat(speelbaarVoor(fav!, i)))
  })

  const mijnLijsten = lijsten && [{ id: FAVORIETEN, titel: 'Favoriete nummers', hoesKlein: null, aantal: fav?.length ?? 0, hart: true }, ...lijsten, null]
  const planken = useMemo(() => albums && Array.from({ length: Math.ceil(albums.length / kolommen) }, (_, i) => albums.slice(i * kolommen, (i + 1) * kolommen)), [albums, kolommen])
  return (
    <Vlak>
      {tab === 'lijsten'
        ? rij(mijnLijsten, (l) => l?.id ?? 'nieuw', (l) => (l ? <LijstRij l={l} /> : <NieuweLijst />), ['Nog geen lijsten'])
        : tab === 'albums'
        ? rij(
          planken,
          (plank) => plank[0]!.id,
          (plank) => (
            <View style={{ flexDirection: 'row', gap: 16, marginBottom: 22 }}>
              {plank.map((a) => (
                <AlbumTegel key={a.id} a={a} breed={tegel} sub={a.artiest} />
              ))}
            </View>
          ),
          ['Nog geen albums', 'Zoek er een en bewaar hem met het plusje.'],
        )
        : tab === 'artiesten'
        ? rij(
          artiesten,
          (a) => a.id,
          (a) => (
            <Pressable accessibilityRole="button" onPress={() => router.push(`/artiest/${a.id}`)} style={({ pressed }) => [styles.regel, { minHeight: 62, borderBottomWidth: 1, borderColor: k.line }, pressed && { opacity: 0.6 }]}>
              <Txt size={19} weight={550} numberOfLines={1} style={{ flex: 1 }}>
                {a.naam}
              </Txt>
              <Icon name="door" size={20} color={k.soft} />
            </Pressable>
          ),
          ['Nog geen artiesten', 'Ze komen hier vanzelf als je albums bewaart.'],
        )
        : rij(
          fav,
          (n) => n.uri,
          (n, i) => (
            <NummerRij
              n={n}
              aan={nu?.uri === n.uri}
              accent={k.dark ? tint.tekstDonker : tint.tekst}
              lijstId={FAVORIETEN}
              plek={i}
              speel={speel}
            />
          ),
          ['Nog geen favorieten', 'Tik bij een nummer op de drie puntjes.'],
        )}
      {claudeSheet}
    </Vlak>
  )
}

/** De plaats onder de speelbare nummers, want alleen die komen op de plaat. */
export const speelbaarVoor = (lijst: { speelbaar: boolean }[], i: number) => lijst.slice(0, i).filter((n) => n.speelbaar).length

function NieuweLijst() {
  const k = useTone()
  return (
    <Pressable accessibilityRole="button" onPress={() => toon('nieuw', { nummer: null })} style={({ pressed }) => [styles.regel, { minHeight: 78 }, pressed && { opacity: 0.6 }]}>
      <View style={[styles.midden, { width: 62, height: 62, borderRadius: 4, backgroundColor: k.pale }]}>
        <Icon name="plus" />
      </View>
      <Txt weight={550}>
        Nieuwe lijst
      </Txt>
    </Pressable>
  )
}
