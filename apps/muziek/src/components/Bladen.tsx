import { toast } from '@mini/shared/lib/toast'
import { Field } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { useStore } from '@mini/shared/lib/store'
import { useRouter } from 'expo-router'
import { useEffect, useState, type ComponentProps } from 'react'
import { Pressable, View } from 'react-native'
import { aantalNummers, klok } from '../muziek/kanten'
import { uitleg } from '../spotify/api'
import { bekendeLijsten, bewaarNummer, FAVORIETEN, favorieten, haalUitLijst, lijsten, maakLijst, zetInLijst, vergeetAlles } from '../spotify/bieb'
import { logUit } from '../spotify/inlog'
import { apparaten, nummerNu, speelHierna, speelOp, springNaar, stopSpeler, useSpeler, wachtrij, zetVolume } from '../spotify/speler'
import type { Apparaat, Nummer } from '../spotify/vormen'
import { GroteKnop, Hoes, MenuRegel, naarSpotify, Namen, styles } from './Basis'
import { sluit, toon, useBlad } from './bladStand'
import { usePalet } from './kleur'
import { HartVlak } from './Rijen'
import { Schuif } from './Schuif'
import { Teken } from './Teken'

const mis = (fout: unknown) => toast(uitleg(fout))

/** Alle panelen van de app, één keer, boven elk scherm. */
export function Bladen() {
  const { blad, nummer, lijstId } = useBlad()
  return (
    <>
      <Hierna open={blad === 'rij'} />
      <Menu open={blad === 'menu'} n={nummer} lijstId={lijstId} />
      <Erbij open={blad === 'erbij'} n={nummer} />
      <NieuweLijst open={blad === 'nieuw'} n={nummer} />
      <Waar open={blad === 'waar'} />
      <Koppeling open={blad === 'spotify'} />
    </>
  )
}

function Blad(props: Pick<ComponentProps<typeof Sheet>, 'open' | 'title' | 'top' | 'footer' | 'children'>) {
  const k = usePalet()
  return <Sheet {...props} onClose={sluit} fill={k.donker ? k.vlak : '#FFFFFF'} ink={k.ink} />
}

const Kop = ({ n }: { n: Nummer }) => (
  <View style={styles.regel}>
    <Hoes url={n.hoesKlein} maat={56} />
    <Namen boven={n.titel} onder={n.artiest} groot={20} />
  </View>
)

function Hierna({ open }: { open: boolean }) {
  const k = usePalet()
  const s = useSpeler()
  const [rij, zetRij] = useState<Nummer[] | null>(null)
  const nu = nummerNu(s)?.uri
  useEffect(() => {
    if (!open) return
    let weg = false
    wachtrij().then((r) => !weg && zetRij(r), mis)
    return () => void (weg = true)
  }, [open, nu, s.door])
  return (
    <Blad
      open={open}
      title={
        <View>
          <Title color={k.ink}>Hierna</Title>
          {s.plaat && (
            <Txt size={16} color={k.sub} style={{ marginTop: 6 }}>
              Uit {s.plaat.bron.titel}
            </Txt>
          )}
        </View>
      }
    >
      <View>
        {rij?.map((n, i) => (
          <Pressable
            key={`${n.uri}-${i}`}
            accessibilityRole="button"
            onPress={() => {
              sluit()
              void springNaar(n, i)
            }}
            style={({ pressed }) => [styles.regel, { minHeight: 62 }, pressed && { opacity: 0.6 }]}
          >
            <Hoes url={n.hoesKlein} maat={46} />
            <Namen boven={n.titel} onder={n.artiest} />
            <Txt size={15} color={k.sub} style={{ fontVariant: ['tabular-nums'] }}>
              {klok(n.duur)}
            </Txt>
          </Pressable>
        ))}
        {!rij?.length && (
          <Txt color={k.ink} style={{ paddingVertical: 12 }}>
            {rij ? 'Dit is het laatste nummer.' : 'Even kijken bij Spotify.'}
          </Txt>
        )}
      </View>
    </Blad>
  )
}

function Menu({ open, n, lijstId }: { open: boolean; n: Nummer | null; lijstId?: string }) {
  const router = useRouter()
  const speelt = !!useSpeler().plaat
  const lijst = useStore(lijsten)?.find((l) => l.id === lijstId)
  if (!n) return null
  const ga = (doe: () => unknown) => () => {
    sluit()
    void doe()
  }
  const uitLijst = async () => {
    try {
      if (lijstId === FAVORIETEN) await bewaarNummer(n, false)
      else await haalUitLijst(lijstId!, n)
      toast(`${n.titel} is uit de lijst`, { label: 'Zet terug', run: () => void (lijstId === FAVORIETEN ? bewaarNummer(n, true) : zetInLijst(lijstId!, n)).catch(mis) }, 6000)
    } catch (fout) {
      mis(fout)
    }
  }
  return (
    <Blad open={open} title={<Kop n={n} />}>
      <View>
        {speelt && <MenuRegel naam="rij" tekst="Speel hierna" doe={ga(async () => (await speelHierna(n)) && toast(`${n.titel} speelt hierna`))} />}
        <MenuRegel naam="plus" tekst="Zet in een afspeellijst" doe={() => toon('erbij')} />
        {(lijstId === FAVORIETEN || lijst?.vanMij) && <MenuRegel naam="kruis" tekst="Haal uit deze lijst" doe={ga(uitLijst)} />}
        {n.albumId && <MenuRegel naam="album" tekst="Naar het album" doe={ga(() => router.push(`/album/${n.albumId!}`))} />}
        {n.artiestId && <MenuRegel naam="artiest" tekst="Naar de artiest" doe={ga(() => router.push(`/artiest/${n.artiestId!}`))} />}
        <MenuRegel naam="spotify" tekst="Open in Spotify" doe={ga(() => naarSpotify(n.uri))} />
      </View>
    </Blad>
  )
}

function Erbij({ open, n }: { open: boolean; n: Nummer | null }) {
  const k = usePalet()
  const mijn = (useStore(lijsten) ?? []).filter((l) => l.vanMij)
  const bekend = useStore(bekendeLijsten)
  const fav = useStore(favorieten) ?? []
  const [bezig, zetBezig] = useState<string | null>(null)
  if (!n) return null

  async function tik(id: string, titel: string, erin: boolean) {
    if (!n || bezig) return
    zetBezig(id)
    try {
      if (id === FAVORIETEN) await bewaarNummer(n, !erin)
      else if (erin) await haalUitLijst(id, n)
      else if (!(await zetInLijst(id, n))) toast(`Staat al in ${titel}`)
    } catch (fout) {
      mis(fout)
    } finally {
      zetBezig(null)
    }
  }

  const rijen = [{ id: FAVORIETEN, titel: 'Favoriete nummers', aantal: fav.length, hoesKlein: null, erin: fav.some((x) => x.uri === n.uri) }, ...mijn.map((l) => ({ ...l, erin: !!bekend[l.id]?.includes(n.uri) }))]
  return (
    <Blad open={open} title={<Kop n={n} />} footer={<GroteKnop tekst="Klaar" doe={sluit} stijl={{ flex: 1 }} />}>
      <View>
        {rijen.map((l) => (
          <Pressable
            key={l.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: l.erin, busy: bezig === l.id }}
            accessibilityLabel={l.titel}
            onPress={() => void tik(l.id, l.titel, l.erin)}
            style={({ pressed }) => [styles.regel, { minHeight: 66 }, (pressed || bezig === l.id) && { opacity: 0.55 }]}
          >
            {l.id === FAVORIETEN ? <HartVlak maat={50} /> : <Hoes url={l.hoesKlein} maat={50} />}
            <Namen boven={l.titel} onder={aantalNummers(l.aantal)} />
            <Vinkje aan={l.erin} />
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => toon('nieuw')} style={({ pressed }) => [styles.regel, { minHeight: 66 }, pressed && { opacity: 0.6 }]}>
          <View style={[styles.midden, { width: 50, height: 50, borderRadius: 4, backgroundColor: k.pale }]}>
            <Teken naam="plus" maat={22} kleur={k.ink} />
          </View>
          <Namen boven="Nieuwe lijst" />
        </Pressable>
      </View>
    </Blad>
  )
}

export function Vinkje({ aan, maat = 28 }: { aan: boolean; maat?: number }) {
  const k = usePalet()
  return <View style={[styles.midden, { width: maat, height: maat, borderRadius: maat / 2 }, aan ? { backgroundColor: k.hoofd } : { borderWidth: 1.6, borderColor: '#8A8F93' }]}>{aan && <Teken naam="vink" maat={maat * 0.64} dikte={2.2} kleur={k.hoofdT} />}</View>
}

function NieuweLijst({ open, n }: { open: boolean; n: Nummer | null }) {
  const k = usePalet()
  const router = useRouter()
  const [naam, zetNaam] = useState('')
  const [bezig, zetBezig] = useState(false)
  async function maak() {
    const titel = naam.trim()
    if (!titel || bezig) return
    zetBezig(true)
    try {
      const id = await maakLijst(titel, n)
      zetNaam('')
      sluit()
      if (n) toast(`${n.titel} staat in ${titel}`)
      else router.push(`/lijst/${id}`)
    } catch (fout) {
      mis(fout)
    } finally {
      zetBezig(false)
    }
  }
  return (
    <Blad open={open} title="Nieuwe lijst" footer={<GroteKnop tekst="Maak lijst" doe={() => void maak()} uit={!naam.trim() || bezig} stijl={{ flex: 1 }} />}>
      <View style={{ gap: 7 }}>
        <Txt size={15} color={k.sub}>
          Naam
        </Txt>
        <Field autoFocus accessibilityLabel="Naam" value={naam} onChangeText={zetNaam} maxLength={100} returnKeyType="done" onSubmitEditing={() => void maak()} style={{ backgroundColor: k.pale, color: k.ink, fontSize: 19 }} />
      </View>
    </Blad>
  )
}

function Waar({ open }: { open: boolean }) {
  const k = usePalet()
  const nu = useSpeler().apparaat
  const [lijst, zetLijst] = useState<Apparaat[] | null>(null)
  useEffect(() => {
    if (!open) return
    let weg = false
    apparaten().then((r) => !weg && zetLijst(r), mis)
    return () => void (weg = true)
  }, [open])
  return (
    <Blad open={open} title="Waar klinkt het?">
      <View>
        {lijst?.map((a) => {
          const aan = a.id === nu?.id
          return (
            <Pressable
              key={a.id ?? a.naam}
              accessibilityRole="radio"
              accessibilityState={{ checked: aan }}
              onPress={() => !aan && void speelOp(a)}
              style={({ pressed }) => [styles.regel, { minHeight: 62, borderBottomWidth: 1, borderColor: k.lijn }, pressed && { opacity: 0.6 }]}
            >
              <Txt size={18} weight={550} color={k.ink} style={{ flex: 1 }}>
                {a.naam}
              </Txt>
              {aan && <Vinkje aan maat={30} />}
            </Pressable>
          )
        })}
        {!lijst?.length && (
          <Txt color={k.ink} style={{ paddingVertical: 12 }}>
            {lijst ? 'Spotify staat nergens aan. Zet een plaat op, dan begint deze telefoon.' : 'Even zoeken.'}
          </Txt>
        )}
      </View>
      {nu?.volume != null && <Schuif waarde={nu.volume} zet={(v) => void zetVolume(v)} />}
    </Blad>
  )
}

function Koppeling({ open }: { open: boolean }) {
  const k = usePalet()
  const weg = async () => {
    sluit()
    stopSpeler()
    await logUit()
    vergeetAlles()
  }
  return (
    <Blad open={open} title="Je Spotify">
      <Txt color={k.sub}>Je muziek komt uit Spotify, en de Spotify-app speelt die af. Als je ontkoppelt, wist deze app alles wat hij van je Spotify onthield. In Spotify zelf verandert niets.</Txt>
      <View>
        <MenuRegel naam="spotify" tekst="Open Spotify" doe={() => naarSpotify('')} />
        <MenuRegel naam="kruis" tekst="Ontkoppel Spotify" doe={() => void weg()} />
      </View>
    </Blad>
  )
}
