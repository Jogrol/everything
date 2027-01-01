import { useStore } from '@mini/shared/lib/store'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { useMemo, useState, type ReactElement } from 'react'
import { FlatList, Pressable, RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTint } from '../muziek/tinten'
import { uitleg } from '../spotify/api'
import { albums as albumStore, alleArtiesten, FAVORIETEN, favorieten, gevolgd, laadBieb, laadFout, lijsten as lijstStore, MAX_FAVORIETEN } from '../spotify/bieb'
import { favorietenPlaat, leg, nummerNu, useSpeler } from '../spotify/speler'
import { Melding, Rond, styles, Wachten } from './Basis'
import { toon } from './bladStand'
import { usePalet } from './kleur'
import { AlbumTegel, LijstRij, NummerRij } from './Rijen'
import { Teken } from './Teken'
import { Vlak } from './Vlak'

const TABS = [
  ['lijsten', 'Afspeellijsten'],
  ['albums', 'Albums'],
  ['artiesten', 'Artiesten'],
  ['nummers', 'Nummers'],
] as const
type Tab = (typeof TABS)[number][0]
/** Blijft staan als je tussendoor de app verlaat, niet na opnieuw opstarten. */
let laatsteTab: Tab = 'lijsten'

/** Je muziek uit Spotify, gewoon op een rij. */
export function Bieb() {
  const k = usePalet()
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
  const kies = (t: Tab) => zetTab((laatsteTab = t))

  const kop = (
    <View style={{ paddingBottom: tab === 'albums' ? 22 : 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title size={38} color={k.ink}>
          Muziek
        </Title>
        <Rond naam="zoek" label="Zoek muziek" doe={() => router.push('/zoek')} />
      </View>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 4, borderRadius: 25, backgroundColor: k.pale }}>
        {TABS.map(([id, naam]) => {
          const aan = id === tab
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: aan }}
              onPress={() => kies(id)}
              style={[styles.midden, { flexGrow: 1, height: 44, paddingHorizontal: 6, borderRadius: 22 }, aan && { backgroundColor: k.donker ? '#FFFFFF24' : k.vlak, boxShadow: k.donker ? undefined : '0 0 0 0.5px #17191B14, 0 6px 14px -8px #17191B59' }]}
            >
              <Txt size={15} weight={550} numberOfLines={1} color={aan ? k.ink : k.sub} style={{ letterSpacing: -0.35 }}>
                {naam}
              </Txt>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
  const voet = (
    <View style={{ alignItems: 'center', paddingTop: 20 }}>
      {tab === 'nummers' && fav?.length === MAX_FAVORIETEN && (
        <Txt size={15} color={k.sub} style={{ marginBottom: 8 }}>
          Dit zijn je nieuwste {MAX_FAVORIETEN}.
        </Txt>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel="Je Spotify, openen of ontkoppelen" onPress={() => toon('spotify')} style={({ pressed }) => [styles.regel, { gap: 9, minHeight: 48, paddingHorizontal: 12 }, pressed && { opacity: 0.6 }]}>
        <Teken naam="spotify" maat={24} kleur={k.ink} />
        <Txt size={15} color={k.sub}>
          Uit je Spotify
        </Txt>
      </Pressable>
    </View>
  )
  const leeg = (er: unknown[] | null, tekst: string) => (er ? <Melding tekst={tekst} /> : fout ? <Melding tekst={uitleg(fout)} knop="Probeer opnieuw" doe={() => void laadBieb(true)} /> : <Wachten />)

  function rij<T>(data: T[] | null, sleutel: (x: T, i: number) => string, teken: (x: T, i: number) => ReactElement, niets: string, extra?: { kolommen: number }) {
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
      {tab === 'lijsten' && rij(mijnLijsten, (l) => l?.id ?? 'nieuw', (l) => (l ? <LijstRij l={l} /> : <NieuweLijst />), '')}
      {tab === 'albums' && rij(albums, (a) => a.id, (a) => <AlbumTegel a={a} breed={tegel} sub={a.artiest} />, 'Nog geen albums. Zoek er een en bewaar hem met het plusje.', { kolommen })}
      {tab === 'artiesten' &&
        rij(
          artiesten,
          (a) => a.id,
          (a) => (
            <Pressable accessibilityRole="button" onPress={() => router.push(`/artiest/${a.id}`)} style={({ pressed }) => [styles.regel, { minHeight: 62, borderBottomWidth: 1, borderColor: k.lijn }, pressed && { opacity: 0.6 }]}>
              <Txt size={19} weight={550} numberOfLines={1} color={k.ink} style={{ flex: 1 }}>
                {a.naam}
              </Txt>
              <Teken naam="door" maat={20} kleur={k.sub} />
            </Pressable>
          ),
          'Nog geen artiesten. Ze komen hier vanzelf als je albums bewaart.',
        )}
      {tab === 'nummers' &&
        rij(
          fav,
          (n) => n.uri,
          (n, i) => (
            <NummerRij
              n={n}
              aan={nu?.uri === n.uri}
              accent={k.donker ? tint.tekstDonker : tint.tekst}
              lijstId={FAVORIETEN}
              speel={() => {
                router.push('/draaitafel')
                void leg(favorietenPlaat(speelbaarVoor(fav!, i)))
              }}
            />
          ),
          'Nog geen favorieten. Tik bij een nummer op de drie puntjes.',
        )}
    </Vlak>
  )
}

/** De plaats onder de speelbare nummers, want alleen die komen op de plaat. */
export const speelbaarVoor = (lijst: { speelbaar: boolean }[], i: number) => lijst.slice(0, i).filter((n) => n.speelbaar).length

function NieuweLijst() {
  const k = usePalet()
  return (
    <Pressable accessibilityRole="button" onPress={() => toon('nieuw', { nummer: null })} style={({ pressed }) => [styles.regel, { minHeight: 78 }, pressed && { opacity: 0.6 }]}>
      <View style={[styles.midden, { width: 62, height: 62, borderRadius: 4, backgroundColor: k.pale }]}>
        <Teken naam="plus" kleur={k.ink} />
      </View>
      <Txt weight={550} color={k.ink}>
        Nieuwe lijst
      </Txt>
    </Pressable>
  )
}
