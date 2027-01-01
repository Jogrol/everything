import { forgetLog, logText } from '@mini/shared/lib/log'
import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Check, Group, Option, Pill } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import { useRouter } from 'expo-router'
import { useEffect, useState, type ComponentProps } from 'react'
import { Share, View } from 'react-native'
import { aantalNummers, klok } from '../muziek/kanten'
import { uitleg } from '../spotify/api'
import { bekendeLijsten, bewaarNummer, FAVORIETEN, favorieten, haalUitLijst, lijsten, maakLijst, zetInLijst, vergeetAlles } from '../spotify/bieb'
import { logUit } from '../spotify/inlog'
import { apparaten, dezeTelefoon, nummerNu, speelHier, speelHierna, speelOp, springNaar, stopSpeler, useSpeler, wachtrij, zetVolume } from '../spotify/speler'
import type { Apparaat, Nummer } from '../spotify/vormen'
import { Hoes, naarSpotify, Namen, styles } from './Basis'
import { sluit, toon, useBlad } from './bladStand'
import { HartVlak } from './Rijen'
import { Schuif } from './Schuif'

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

const Blad = (props: Omit<ComponentProps<typeof Sheet>, 'onClose'>) => <Sheet {...props} onClose={sluit} />

const Kop = ({ n }: { n: Nummer }) => (
  <View style={styles.regel}>
    <Hoes url={n.hoesKlein} maat={56} />
    <Namen boven={n.titel} onder={n.artiest} groot={20} />
  </View>
)

function Hierna({ open }: { open: boolean }) {
  const k = useTone()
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
          <Title>Hierna</Title>
          {s.plaat && (
            <Txt size={16} color={k.soft} style={{ marginTop: 6 }}>
              Uit {s.plaat.bron.titel}
            </Txt>
          )}
        </View>
      }
    >
      {rij?.length ? (
        <Group>
          {rij.map((n, i) => (
            <Option
              key={`${n.uri}-${i}`}
              label={n.titel}
              sub={n.artiest}
              lines={1}
              height={62}
              left={<Hoes url={n.hoesKlein} maat={46} />}
              right={klok(n.duur)}
              onPress={() => {
                sluit()
                void springNaar(n, i)
              }}
            />
          ))}
        </Group>
      ) : (
        <Txt style={{ paddingVertical: 12 }}>{rij ? 'Dit is het laatste nummer.' : 'Even kijken bij Spotify.'}</Txt>
      )}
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
      <Group>
        {speelt && <MenuRegel icon="posten" label="Speel hierna" onPress={ga(async () => (await speelHierna(n)) && toast(`${n.titel} speelt hierna`))} />}
        <MenuRegel icon="plus" label="Zet in een afspeellijst" onPress={() => toon('erbij')} />
        {(lijstId === FAVORIETEN || lijst?.vanMij) && <MenuRegel icon="kruis" label="Haal uit deze lijst" onPress={ga(uitLijst)} />}
        {n.albumId && <MenuRegel icon="album" label="Naar het album" onPress={ga(() => router.push(`/album/${n.albumId!}`))} />}
        {n.artiestId && <MenuRegel icon="pers" label="Naar de artiest" onPress={ga(() => router.push(`/artiest/${n.artiestId!}`))} />}
        <MenuRegel icon="spotify" label="Open in Spotify" onPress={ga(() => naarSpotify(n.uri))} />
      </Group>
    </Blad>
  )
}

function Erbij({ open, n }: { open: boolean; n: Nummer | null }) {
  const k = useTone()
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
    <Blad open={open} title={<Kop n={n} />} footer={<Pill label="Klaar" onPress={sluit} />}>
      <Group>
        {rijen.map((l) => (
          <Option
            key={l.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: l.erin, busy: bezig === l.id }}
            accessibilityLabel={l.titel}
            label={l.titel}
            sub={aantalNummers(l.aantal)}
            lines={1}
            height={66}
            style={bezig === l.id && { opacity: 0.55 }}
            left={l.id === FAVORIETEN ? <HartVlak maat={50} /> : <Hoes url={l.hoesKlein} maat={50} />}
            right={<Vinkje aan={l.erin} />}
            onPress={() => void tik(l.id, l.titel, l.erin)}
          />
        ))}
        <Option
          key="nieuw"
          label="Nieuwe lijst"
          height={66}
          left={
            <View style={[styles.midden, { width: 50, height: 50, borderRadius: 4, backgroundColor: k.pale }]}>
              <Icon name="plus" size={22} />
            </View>
          }
          onPress={() => toon('nieuw')}
        />
      </Group>
    </Blad>
  )
}

/** In deze app is zwart de accentkleur, en in het donker wit. */
export function Vinkje({ aan, maat }: { aan: boolean; maat?: number }) {
  const k = useTone()
  return <Check on={aan} fill={k.main} mark={k.mainInk} size={maat} />
}

function MenuRegel({ icon, ...rest }: { icon: IconName; label: string; onPress: () => void }) {
  return <Option {...rest} left={<Icon name={icon} />} />
}

function NieuweLijst({ open, n }: { open: boolean; n: Nummer | null }) {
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
    <Blad open={open} title="Nieuwe lijst" footer={<Pill label="Maak lijst" disabled={!naam.trim() || bezig} onPress={() => void maak()} />}>
      <Field label="Naam" autoFocus value={naam} onChangeText={zetNaam} maxLength={100} returnKeyType="done" onSubmitEditing={() => void maak()} />
    </Blad>
  )
}

function Waar({ open }: { open: boolean }) {
  const nu = useSpeler().apparaat
  const [lijst, zetLijst] = useState<Apparaat[] | null>(null)
  useEffect(() => {
    if (!open) return
    let weg = false
    apparaten().then((r) => !weg && zetLijst(r), mis)
    return () => void (weg = true)
  }, [open])
  const zelfde = (a: Apparaat, b: Apparaat | null) => !!b && (a.id && b.id ? a.id === b.id : a.naam === b.naam)
  // Wat er speelt hoort er altijd bij, ook als Spotify het net niet noemt
  const rij = lijst && (nu?.vast && !lijst.some((a) => zelfde(a, nu)) ? [nu, ...lijst] : lijst)
  return (
    <Blad open={open} title="Waar klinkt het?">
      {rij?.length ? (
        <Group>
          {rij.map((a) => {
            const aan = zelfde(a, nu)
            return <Option key={a.id ?? a.naam} accessibilityRole="radio" accessibilityState={{ checked: aan }} label={a.naam} right={<Vinkje aan={aan} />} onPress={() => {
              if (aan) return
              // Anders ligt de uitleg achter dit blad
              if (a.vast) sluit()
              void speelOp(a)
            }} />
          })}
          {nu && !dezeTelefoon(rij) && <Option label="Deze telefoon" onPress={() => void speelHier()} />}
        </Group>
      ) : (
        <Txt style={{ paddingVertical: 12 }}>{lijst ? 'Spotify staat nergens aan. Zet een plaat op, dan begint deze telefoon.' : 'Even zoeken.'}</Txt>
      )}
      {nu?.volume != null && <Schuif waarde={nu.volume} zet={(v) => void zetVolume(v)} />}
    </Blad>
  )
}

function Koppeling({ open }: { open: boolean }) {
  const k = useTone()
  const weg = async () => {
    sluit()
    stopSpeler()
    await logUit()
    vergeetAlles()
    forgetLog()
  }
  return (
    <Blad open={open} title="Je Spotify">
      <Txt color={k.soft}>Je muziek komt uit Spotify, en de Spotify-app speelt die af. Als je ontkoppelt, wist deze app alles wat hij van je Spotify onthield. In Spotify zelf verandert niets.</Txt>
      <Group>
        <MenuRegel icon="spotify" label="Open Spotify" onPress={() => naarSpotify('')} />
        <MenuRegel icon="deel" label="Deel logboek" onPress={() => void Share.share({ message: logText() }).catch(() => {})} />
        <MenuRegel icon="kruis" label="Ontkoppel Spotify" onPress={() => void weg()} />
      </Group>
    </Blad>
  )
}
