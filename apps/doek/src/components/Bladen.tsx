import { useStore } from '@mini/shared/lib/store'
import { Group, Option, Pill, Switch } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { CABARET } from '@mini/shared/uit/bronnen'
import { useState } from 'react'
import { Linking, View } from 'react-native'
import { sleutel, wisselAgenda } from '../agenda'
import { blad, sluit } from '../blad'
import { dagNaam, hoofdletter, tijd, type CabaretKaart, type Kaart } from '../kaarten'
import { afspraken, agendas, allesTerug, bezig, geluid, trailers, trailersMislukt, vandaag, ververs, weg } from '../stand'

/** De panelen van onderen: alle data van een voorstelling, een dag kiezen, en de instellingen. */
export function Bladen() {
  const nu = useStore(blad)
  const kaart = useLaatste(nu?.soort === 'meer' || nu?.soort === 'dag' ? nu.kaart : null)
  const { claudeButton, claudeSheet } = useClaudeControl()
  return (
    <>
      <Sheet
        open={nu?.soort === 'meer' || nu?.soort === 'dag'}
        onClose={sluit}
        title={nu?.soort === 'dag' ? 'Welke dag' : (kaart?.titel ?? '')}
        footer={
          kaart && (
            <>
              {nu?.soort !== 'dag' && <Pill pale label={kaart.soort === 'trailer' ? 'Op YouTube' : 'Kaartjes'} icon={kaart.soort === 'trailer' ? 'speel' : 'kaartje'} onPress={() => void Linking.openURL(kaart.link)} />}
              <Pill label="Klaar" onPress={sluit} />
            </>
          )
        }
      >
        {kaart && (
          <Txt color={color.soft} style={{ lineHeight: 24 }}>
            {nu?.soort === 'dag' ? `Dan staat ${kaart.titel} in je agenda.` : kaart.regel}
          </Txt>
        )}
        {kaart?.soort === 'cabaret' && <Dagen kaart={kaart} />}
      </Sheet>
      <Instellingen open={nu?.soort === 'instellingen'} claude={claudeButton} />
      {claudeSheet}
    </>
  )
}

/** Houdt de inhoud vast terwijl het paneel dichtschuift. */
function useLaatste(kaart: Kaart | null) {
  const [was, setWas] = useState(kaart)
  if (kaart && kaart !== was) setWas(kaart)
  return kaart ?? was
}

const STATUS = { vrij: '', bijna: ', laatste kaarten', uit: ', uitverkocht', weg: '' }

function Dagen({ kaart }: { kaart: CabaretKaart }) {
  const erin = useStore(afspraken)
  const nu = vandaag()
  return (
    <Group>
      {kaart.avonden.map((a) => {
        const aan = !!erin[sleutel(kaart, a)]
        return (
          <Option
            key={a.start}
            label={`${hoofdletter(dagNaam(a.start, nu))} om ${tijd(a.start)}`}
            sub={`${kaart.zaal}${STATUS[a.status]}`}
            accessibilityLabel={`${dagNaam(a.start, nu)} om ${tijd(a.start)}, ${aan ? 'staat in je agenda, haal eruit' : 'zet in je agenda'}`}
            right={
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: aan ? color.doek : color.pale }}>
                <Icon name={aan ? 'vink' : 'agenda'} size={21} />
              </View>
            }
            onPress={() => {
              sluit()
              void wisselAgenda(kaart, a)
            }}
          />
        )
      })}
    </Group>
  )
}

function Instellingen({ open, claude }: { open: boolean; claude: React.ReactNode }) {
  const aan = useStore(geluid)
  const verborgen = useStore(weg).length
  const lijsten = useStore(agendas)
  const films = useStore(trailers).length
  const filmFout = useStore(trailersMislukt)
  const haalt = useStore(bezig)
  return (
    <Sheet open={open} onClose={sluit} title="Instellingen" footer={<Pill label="Klaar" onPress={sluit} />}>
      <Group>
        <Switch label="Geluid bij trailers" icon={aan ? 'luid' : 'demp'} on={aan} onPress={() => geluid.set(!aan)} />
        {verborgen > 0 && <Option label="Toon weer wat je wegtikte" sub={verborgen === 1 ? 'Eén kaart' : `${verborgen} kaarten`} icon="herhaal" onPress={allesTerug} />}
      </Group>
      <Group>
        {CABARET.map((b) => {
          const l = lijsten[b.id]
          return <Option key={b.id} disabled label={b.zaal} sub={l?.fout ? (l.lijst.length ? 'Nu niet bereikbaar, dit is de vorige lijst' : 'Nu niet bereikbaar') : l ? 'Agenda van het theater zelf, elke dag ververst' : 'Nog niet opgehaald'} right={l ? `${l.lijst.length}` : ''} />
        })}
        <Option disabled label="Trailers" sub={filmFout ? 'YouTube is nu niet bereikbaar' : 'Tien kanalen op YouTube'} right={films ? `${films}` : ''} />
        <Option label={haalt ? 'Bezig met ophalen' : 'Haal opnieuw op'} icon="herhaal" disabled={haalt} onPress={() => void ververs(true)} />
      </Group>
      {claude}
    </Sheet>
  )
}
