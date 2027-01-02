import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { useFollow } from '@mini/shared/ui/motion'
import { Arrive, PullList, Shared, useOpening } from '@mini/shared/ui/Opening'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { useMemo, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { aantalNummers, speelduur, zoekPlek } from '../muziek/kanten'
import { useTint } from '../muziek/tinten'
import { uitleg } from '../spotify/api'
import { albums, bewaarAlbum, FAVORIETEN, nietTeOpenen } from '../spotify/bieb'
import { leg, legDoorElkaar, nummerNu, useSpeler, wissel, type Plaat } from '../spotify/speler'
import type { Album, Nummer } from '../spotify/vormen'
import { Hoes, Melding, naarSpotify, Wachten } from './Basis'
import { MiniPlaat } from './MiniPlaat'
import { HartVlak, NummerRij } from './Rijen'
import { Vlak } from './Vlak'

interface Props {
  plaat: Plaat | null
  nummers: Nummer[] | null
  hoes: string | null
  uri: string | null
  album?: Album
  fout: unknown
  opnieuw: () => void
  /** Favorieten: de plaat begint bij het nummer dat je aantikt. */
  plaatVanaf?: (i: number) => Plaat
  /** Onder de knoppen, bijvoorbeeld waarom dit album op Ontdek staat. */
  erbij?: ReactNode
}

/** Een album of een afspeellijst: hoes met de plaat er half uit, spelen, en de nummers. */
export function Pagina({ plaat, nummers, hoes, uri, album, fout, opnieuw, plaatVanaf, erbij }: Props) {
  const k = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const s = useSpeler()
  const tint = useTint(hoes)
  const bewaard = (useStore(albums) ?? []).some((a) => a.id === album?.id)
  const isLijst = !album
  const hier = !!plaat && s.plaat?.bron.id === plaat.bron.id
  const nu = nummerNu(s)
  const totaal = useMemo(() => (nummers ?? []).reduce((som, n) => som + n.duur, 0), [nummers])
  const accent = k.dark ? tint.tekstDonker : tint.tekst
  const groot = Math.min(244, width - 130)

  // De plaat schuift uit de hoes zodra hij er is
  const uit = useFollow(plaat ? 1 : 0, 'spring')
  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')))
  const { v, origin } = opening
  // In de platenbak stak hij al een stukje uit
  const stak = origin?.parts.plaat ? 0.3 : 0
  const schuif = useAnimatedStyle(() => {
    const t = origin ? Math.max(0, Math.min(1, (v.get() - 0.55) / 0.45)) : 1
    return { transform: [{ translateX: groot * (0.1 + Math.max(stak, uit.get() * t) * 0.335) }] }
  })

  const opzetten = (gelukt: Promise<boolean>) => {
    router.push('/draaitafel')
    void gelukt
  }
  const speel = useStable((_: Nummer, i: number) => {
    if (!plaat || !nummers) return
    if (plaatVanaf) return opzetten(leg(plaatVanaf(i)))
    const n = nummers[i]!
    // Op een lijst kan hetzelfde nummer vaker staan; dan telt de plek
    const kant = plaat.kanten.findIndex((k) => k.includes(n))
    const plek = kant >= 0 ? { kant, nr: plaat.kanten[kant]!.indexOf(n) } : zoekPlek(plaat.kanten, n.uri)
    if (plek) opzetten(leg(plaat, plek.kant, plek.nr))
  })

  const kop = (
    <View style={{ paddingBottom: 6 }}>
      <Arrive rise={0} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Round icon="terug" label="Terug" box={48} size={23} fill={k.pale} onPress={close} />
        {uri && <Round icon="spotify" label="Open in Spotify" box={48} size={26} onPress={() => naarSpotify(uri)} />}
      </Arrive>
      <Shared name="hoes" style={{ width: groot, height: groot, marginTop: 20 }}>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 10 }, schuif]}>
          <MiniPlaat maat={groot - 20} kl={tint.kl} zacht={tint.zacht} draait={hier && s.speelt} />
        </Animated.View>
        {plaat?.bron.soort === 'favorieten' ? <HartVlak maat={groot} /> : <Hoes url={hoes} maat={groot} schaduw />}
      </Shared>
      <Shared name="titel" size={34} style={{ marginTop: 24 }}>
        <Title size={34}>{plaat?.bron.titel ?? album?.titel ?? ' '}</Title>
      </Shared>
      <Arrive>
        {album && (
          <Pressable accessibilityRole="button" disabled={!album.artiestId} onPress={() => router.push(`/artiest/${album.artiestId!}`)} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginBottom: -8 }}>
            <Txt size={18} weight={550}>
              {album.artiest}
            </Txt>
          </Pressable>
        )}
        {nummers && (
          <Txt size={16} color={k.soft} style={{ marginTop: 8 }}>
            {album ? `${album.jaar}, ${speelduur(totaal)}` : nummers.length ? `${aantalNummers(nummers.length)}, ${speelduur(totaal)}` : 'Nog geen nummers'}
          </Txt>
        )}
        {!!nummers?.length && plaat && (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 20, marginBottom: 8 }}>
            <Pill label={hier && s.speelt ? 'Pauze' : 'Speel'} icon={hier && s.speelt ? 'pauze' : 'speel'} onPress={() => (hier ? void wissel() : opzetten(leg(plaat)))} />
            <Round icon="hussel" label="Speel door elkaar" box={56} size={25} fill={k.pale} onPress={() => opzetten(legDoorElkaar(plaat))} />
            {album && (
            <Round icon={bewaard ? 'vink' : 'plus'} label={bewaard ? 'Haal uit je albums' : 'Bewaar bij je albums'} box={56} size={24} fill={k.pale} onPress={() =>
                  void bewaarAlbum(album, !bewaard).then(
                    () => toast(bewaard ? `${album.titel} is uit je albums` : `${album.titel} staat bij je albums`),
                    (f) => toast(uitleg(f)),
                  )
              } />
            )}
          </View>
        )}
        {erbij}
      </Arrive>
    </View>
  )

  return (
    <Vlak opening={opening}>
      <PullList
        data={nummers ?? []}
        keyExtractor={(n, i) => `${n.uri}-${i}`}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: aboveBar(insets.bottom) + 10, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={kop}
        ListEmptyComponent={
          nummers ? (
            <Melding kop="Nog leeg" tekst="Zoek een nummer en zet het hierin." knop="Zoek muziek" doe={() => router.push('/zoek')} />
          ) : fout ? (
            nietTeOpenen(fout) && uri ? (
              <Melding kop="Niet te openen" tekst="Deze lijst is van Spotify zelf. Die laat hij niet in andere apps zien." knop="Open in Spotify" doe={() => naarSpotify(uri)} />
            ) : (
              <Melding kop="Dit laadt niet" tekst={uitleg(fout)} knop="Probeer opnieuw" doe={opnieuw} />
            )
          ) : (
            <Wachten maat={48} />
          )
        }
        renderItem={({ item, index }) => (
          <Arrive n={1 + index}>
            <NummerRij n={item} cijfer={isLijst ? undefined : index + 1} aan={hier && nu?.uri === item.uri} accent={accent} speel={speel} plek={index} lijstId={isLijst ? (plaat?.bron.soort === 'favorieten' ? FAVORIETEN : plaat?.bron.id) : undefined} />
          </Arrive>
        )}
      />
    </Vlak>
  )
}
