import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { aantalNummers, speelduur, zoekPlek } from '../muziek/kanten'
import { useTint } from '../muziek/tinten'
import { uitleg } from '../spotify/api'
import { albums, bewaarAlbum, FAVORIETEN, nietTeOpenen } from '../spotify/bieb'
import { leg, legDoorElkaar, nummerNu, useSpeler, wissel, type Plaat } from '../spotify/speler'
import type { Album, Nummer } from '../spotify/vormen'
import { GroteKnop, Hoes, Melding, naarSpotify, Rond, Wachten } from './Basis'
import { usePalet } from './kleur'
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
}

/** Een album of een afspeellijst: hoes met de plaat er half uit, spelen, en de nummers. */
export function Pagina({ plaat, nummers, hoes, uri, album, fout, opnieuw, plaatVanaf }: Props) {
  const k = usePalet()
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
  const accent = k.donker ? tint.tekstDonker : tint.tekst
  const groot = Math.min(244, width - 130)

  const opzetten = (gelukt: Promise<boolean>) => {
    router.push('/draaitafel')
    void gelukt
  }
  const speel = (i: number) => {
    if (!plaat || !nummers) return
    if (plaatVanaf) return opzetten(leg(plaatVanaf(i)))
    const n = nummers[i]!
    // Op een lijst kan hetzelfde nummer vaker staan; dan telt de plek
    const kant = plaat.kanten.findIndex((k) => k.includes(n))
    const plek = kant >= 0 ? { kant, nr: plaat.kanten[kant]!.indexOf(n) } : zoekPlek(plaat.kanten, n.uri)
    if (plek) opzetten(leg(plaat, plek.kant, plek.nr))
  }

  const kop = (
    <View style={{ paddingBottom: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Rond naam="terug" label="Terug" teken={23} doe={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        {uri && <Rond naam="spotify" label="Open in Spotify" teken={26} vlak="transparent" doe={() => naarSpotify(uri)} />}
      </View>
      <View style={{ height: groot, marginTop: 20 }}>
        <View style={{ position: 'absolute', left: groot * 0.435, top: 10 }}>
          <MiniPlaat maat={groot - 20} kl={tint.kl} zacht={tint.zacht} draait={hier && s.speelt} />
        </View>
        {plaat?.bron.soort === 'favorieten' ? <HartVlak maat={groot} /> : <Hoes url={hoes} maat={groot} schaduw />}
      </View>
      <Title size={34} color={k.ink} style={{ marginTop: 24 }}>
        {plaat?.bron.titel ?? ' '}
      </Title>
      {album && (
        <Pressable accessibilityRole="button" disabled={!album.artiestId} onPress={() => router.push(`/artiest/${album.artiestId!}`)} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginBottom: -8 }}>
          <Txt size={18} weight={550} color={k.ink}>
            {album.artiest}
          </Txt>
        </Pressable>
      )}
      {nummers && (
        <Txt size={16} color={k.sub} style={{ marginTop: 8 }}>
          {album ? `${album.jaar}, ${speelduur(totaal)}` : nummers.length ? `${aantalNummers(nummers.length)}, ${speelduur(totaal)}` : 'Nog geen nummers'}
        </Txt>
      )}
      {!!nummers?.length && plaat && (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20, marginBottom: 8 }}>
          <GroteKnop naam={hier && s.speelt ? 'pauze' : 'speel'} tekst={hier && s.speelt ? 'Pauze' : 'Speel'} doe={() => (hier ? void wissel() : opzetten(leg(plaat)))} stijl={{ flex: 1 }} />
          <Rond naam="hussel" label="Speel door elkaar" maat={56} teken={25} doe={() => opzetten(legDoorElkaar(plaat))} />
          {album && (
            <Rond
              naam={bewaard ? 'vink' : 'plus'}
              label={bewaard ? 'Haal uit je albums' : 'Bewaar bij je albums'}
              maat={56}
              doe={() =>
                void bewaarAlbum(album, !bewaard).then(
                  () => toast(bewaard ? `${album.titel} is uit je albums` : `${album.titel} staat bij je albums`),
                  (f) => toast(uitleg(f)),
                )
              }
            />
          )}
        </View>
      )}
    </View>
  )

  return (
    <Vlak>
      <FlatList
        data={nummers ?? []}
        keyExtractor={(n, i) => `${n.uri}-${i}`}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: aboveBar(insets.bottom) + 10, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={kop}
        ListEmptyComponent={
          nummers ? (
            <Melding tekst="Nog leeg. Zoek een nummer en zet het hierin." knop="Zoek muziek" doe={() => router.push('/zoek')} />
          ) : fout ? (
            nietTeOpenen(fout) && uri ? (
              <Melding tekst="Deze lijst is van Spotify zelf. Die laat hij niet in andere apps zien." knop="Open in Spotify" doe={() => naarSpotify(uri)} />
            ) : (
              <Melding tekst={uitleg(fout)} knop="Probeer opnieuw" doe={opnieuw} />
            )
          ) : (
            <Wachten maat={48} />
          )
        }
        renderItem={({ item, index }) => (
          <NummerRij n={item} cijfer={isLijst ? undefined : index + 1} aan={hier && nu?.uri === item.uri} accent={accent} speel={() => speel(index)} lijstId={isLijst ? (plaat?.bron.soort === 'favorieten' ? FAVORIETEN : plaat?.bron.id) : undefined} />
        )}
      />
    </Vlak>
  )
}
