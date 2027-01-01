import { useStore } from '@mini/shared/lib/store'
import { Round, Segment } from '@mini/shared/ui/Buttons'
import { useClaudeNote } from '@mini/shared/ui/ClaudeSheet'
import { Icon } from '@mini/shared/ui/Icon'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { useMemo, useState, type ReactElement } from 'react'
import { FlatList, Pressable, RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTint } from '../muziek/tinten'
import { uitleg } from '../spotify/api'
import { albums as albumStore, alleArtiesten, FAVORIETEN, favorieten, gevolgd, laadBieb, laadFout, lijsten as lijstStore, MAX_FAVORIETEN } from '../spotify/bieb'
import { favorietenPlaat, leg, nummerNu, useSpeler } from '../spotify/speler'
import { Melding, styles, Wachten } from './Basis'
import { toon } from './bladStand'
import { AlbumTegel, LijstRij, NummerRij } from './Rijen'
import { Vlak } from './Vlak'

const TABS = [
  ['lijsten', 'Afspeellijsten'],
  ['albums', 'Albums'],
  ['artiesten', 'Artiesten'],
  ['nummers', 'Nummers'],
] as const
type Tab = (typeof TABS)[number][0]
/** Kop en uitleg als er niets staat. */
type Niets = [kop: string, tekst?: string]
const CLAUDE =
  'Claude bedient je muziek via Spotify. Koppel Spotify in de Claude-app en vraag om een plaat op te zetten, iets in de wachtrij te zetten of een lijst te maken. Wat Claude verandert, zie je hier terug.'
/** Blijft staan als je tussendoor de app verlaat, niet na opnieuw opstarten. */
let laatsteTab: Tab = 'lijsten'

/** Je muziek uit Spotify, gewoon op een rij. */
export function Bieb() {
  const k = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const [tab, zetTab] = useState<Tab>(laatsteTab)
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
  const tegel = Math.floor((width - 40 - 16 * (kolommen - 1)) / kolommen)
  const { claudeButton, claudeSheet } = useClaudeNote(CLAUDE)
  const kies = (t: Tab) => zetTab((laatsteTab = t))

  const kop = (
    <View style={{ paddingBottom: tab === 'albums' ? 22 : 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title size={38}>
          Muziek
        </Title>
        <Round icon="zoek" label="Zoek muziek" box={48} size={24} fill={k.pale} onPress={() => router.push('/zoek')} />
      </View>
      <Segment tabs tall uneven options={TABS} value={tab} onChange={kies} />
    </View>
  )
  const voet = (
    <View style={{ alignItems: 'center', paddingTop: 20 }}>
      {tab === 'nummers' && fav?.length === MAX_FAVORIETEN && (
        <Txt size={15} color={k.soft} style={{ marginBottom: 8 }}>
          Dit zijn je nieuwste {MAX_FAVORIETEN}.
        </Txt>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel="Je Spotify, openen of ontkoppelen" onPress={() => toon('spotify')} style={({ pressed }) => [styles.regel, { gap: 9, minHeight: 48, paddingHorizontal: 12 }, pressed && { opacity: 0.6 }]}>
        <Icon name="spotify" />
        <Txt size={15} color={k.soft}>
          Uit je Spotify
        </Txt>
      </Pressable>
      {claudeButton}
    </View>
  )
  const leeg = (er: unknown[] | null, [kop, tekst]: Niets) => (er ? <Melding kop={kop} tekst={tekst} /> : fout ? <Melding kop="Je muziek laadt niet" tekst={uitleg(fout)} knop="Probeer opnieuw" doe={() => void laadBieb(true)} /> : <Wachten />)

  function rij<T>(data: T[] | null, sleutel: (x: T, i: number) => string, teken: (x: T, i: number) => ReactElement, niets: Niets, extra?: { kolommen: number }) {
    return (
      <FlatList
        // Een andere indeling is een andere lijst
        key={`${tab}-${extra?.kolommen ?? 1}`}
        data={data ?? []}
        keyExtractor={sleutel}
        renderItem={({ item, index }) => teken(item, index)}
        numColumns={extra?.kolommen}
        columnWrapperStyle={extra && { gap: 16, marginBottom: 22 }}
        ListHeaderComponent={kop}
        ListFooterComponent={voet}
        ListEmptyComponent={leeg(data, niets)}
        contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: aboveBar(insets.bottom), paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={ververst} onRefresh={() => (zetVerverst(true), void laadBieb(true).finally(() => zetVerverst(false)))} progressViewOffset={insets.top} />}
      />
    )
  }

  const mijnLijsten = lijsten && [{ id: FAVORIETEN, titel: 'Favoriete nummers', hoesKlein: null, aantal: fav?.length ?? 0, hart: true }, ...lijsten, null]
  return (
    <Vlak>
      {tab === 'lijsten' && rij(mijnLijsten, (l) => l?.id ?? 'nieuw', (l) => (l ? <LijstRij l={l} /> : <NieuweLijst />), ['Nog geen lijsten'])}
      {tab === 'albums' && rij(albums, (a) => a.id, (a) => <AlbumTegel a={a} breed={tegel} sub={a.artiest} />, ['Nog geen albums', 'Zoek er een en bewaar hem met het plusje.'], { kolommen })}
      {tab === 'artiesten' &&
        rij(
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
        )}
      {tab === 'nummers' &&
        rij(
          fav,
          (n) => n.uri,
          (n, i) => (
            <NummerRij
              n={n}
              aan={nu?.uri === n.uri}
              accent={k.dark ? tint.tekstDonker : tint.tekst}
              lijstId={FAVORIETEN}
              speel={() => {
                router.push('/draaitafel')
                void leg(favorietenPlaat(speelbaarVoor(fav!, i)))
              }}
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
