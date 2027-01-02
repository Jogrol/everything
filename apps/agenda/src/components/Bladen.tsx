import { longDate, shortDate } from '@mini/shared/todos/dates'
import { useStore } from '@mini/shared/lib/store'
import { Group, Option, Pill, Remove, Segment, Switch } from '@mini/shared/ui/Buttons'
import { Field, Labeled } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { antwoord, type Keren } from '../agenda/bewerk'
import { dagVan, duur, hoofdletter, minuten, uur, wanneer, type Afspraak } from '../agenda/dag'
import { inWoorden } from '../agenda/regel'
import { agendas, staatAan, useKeuze, zetAan, zoek } from '../agenda/stand'
import type { Antwoord, Bron } from '../agenda/vormen'
import { bewerk, blad, gaNaar, meld, open, openApp, openBijBron, OUTLOOK, sluit, toonDag, vraagWeg, type Blad } from '../blad'
import { Vorm } from './Vorm'

/** Alle panelen. Een paneel dat dichtschuift, houdt zijn inhoud tot het weg is. */
export function Bladen() {
  const nu = useStore(blad)
  const laatst = useRef<Partial<Record<Blad['soort'], Blad>>>({})
  if (nu) laatst.current[nu.soort] = nu
  const van = <S extends Blad['soort']>(soort: S) => laatst.current[soort] as Extract<Blad, { soort: S }> | undefined
  const aan = (soort: Blad['soort']) => nu?.soort === soort
  const [o, v, k] = [van('open'), van('vorm'), van('keren')]
  return (
    <>
      {o && <Open open={aan('open')} a={o.afspraak} bron={o.bron} />}
      {v && <Vorm open={aan('vorm')} blad={v} />}
      {k && <KiesKeren open={aan('keren')} blad={k} />}
      <Zoek open={aan('zoek')} begin={van('zoek')?.woorden ?? ''} />
      <Bronnen open={aan('bronnen')} />
    </>
  )
}

const meldingTekst = (m: number) => (m === 0 ? 'Als het begint' : m % 1440 === 0 ? `${m / 1440} ${m === 1440 ? 'dag' : 'dagen'} ervoor` : `${duur(m)} ervoor`)
const naamVan = (g: Bron['gasten'][number]) => g.naam || g.adres?.split('@')[0] || ''

function Open({ open: aan, a, bron }: { open: boolean; a: Afspraak; bron: Bron | null }) {
  const [gekozen, zetGekozen] = useState<Antwoord | null>(a.antwoord)
  useEffect(() => zetGekozen(a.antwoord), [a])
  const gasten = (bron?.gasten ?? []).filter((g) => g.adres?.toLowerCase() !== a.agenda.eigenaar.toLowerCase() && g.antwoord !== 2).map(naamVan).filter(Boolean)
  const regels = [
    a.plek && !/^https?:/.test(a.plek) && (['Waar', a.plek] as const),
    gasten.length > 0 && (['Met', gasten.length > 6 ? `${gasten.slice(0, 5).join(', ')} en nog ${gasten.length - 5}` : gasten.join(', ').replace(/, ([^,]+)$/, ' en $1')] as const),
    bron?.regel && a.herhaalt && (['Herhaalt', inWoorden(bron.regel)] as const),
    bron && bron.meldingen.length > 0 && (['Melding', bron.meldingen.map(meldingTekst).join(', ')] as const),
    ['Agenda', a.agenda.groep === 'Outlook' ? `${a.agenda.naam} (Outlook)` : a.agenda.naam] as const,
  ].filter((r) => !!r)
  const heen = a.gesprek ? 'Doe mee' : a.plek ? (/^https?:/.test(a.plek) ? 'Open link' : 'Route') : null
  return (
    <Sheet
      open={aan}
      onClose={sluit}
      title={
        <View>
          <Title>{a.titel}</Title>
          <Txt color={color.soft} style={{ marginTop: 9 }}>
            {wanneer(a)}
          </Txt>
        </View>
      }
      footer={
        <>
          {a.magWijzigen && <Remove label="Verwijder afspraak" onPress={() => void vraagWeg(a)} />}
          {heen && <Pill pale={a.magWijzigen} label={heen} icon={a.gesprek || heen === 'Open link' ? undefined : 'plek'} onPress={() => gaNaar(a)} />}
          {a.magWijzigen ? (
            <Pill label="Wijzig" icon="pen" onPress={() => void bewerk(a)} />
          ) : (
            <Pill pale={!!heen} label={a.agenda.groep === 'Outlook' ? 'Open Outlook' : 'Open in Google'} onPress={() => openBijBron(a)} />
          )}
        </>
      }
    >
      {a.uitnodiging && (
        <Labeled label="Kom je?" hint={a.herhaalt ? 'Dit geldt voor alle keren.' : undefined}>
          <Segment
            tall
            options={[['Ja', 'Ja'], ['Misschien', 'Misschien'], ['Nee', 'Nee']]}
            value={(gekozen ?? '') as Antwoord}
            onChange={(x) => {
              zetGekozen(x)
              void meld(antwoord(a, x))
            }}
          />
        </Labeled>
      )}
      <Group>
        {regels.map(([naam, waarde]) => (
          <View key={naam} style={styles.regel}>
            <Txt color={color.soft}>{naam}</Txt>
            <Txt weight={550} selectable style={{ flex: 1, textAlign: 'right' }}>
              {waarde}
            </Txt>
          </View>
        ))}
      </Group>
      {!!a.notitie && (
        <Labeled label="Notitie">
          <Txt selectable numberOfLines={40} style={{ lineHeight: 24 }}>
            {a.notitie}
          </Txt>
        </Labeled>
      )}
    </Sheet>
  )
}

const kerenNaam: Record<Keren, string> = { deze: 'Alleen deze', later: 'Deze en alles erna', alle: 'Alle keren' }

function KiesKeren({ open: aan, blad: { afspraak: a, keren, wat, doe } }: { open: boolean; blad: Extract<Blad, { soort: 'keren' }> }) {
  const d = shortDate(dagVan(a))
  const erbij: Record<Keren, string> = { deze: d, later: `vanaf ${d}`, alle: '' }
  return (
    <Sheet
      open={aan}
      onClose={sluit}
      title={
        <View>
          <Title>{a.titel} herhaalt zich</Title>
          <Txt color={color.soft} style={{ marginTop: 9 }}>
            {wat === 'weg' ? 'Welke keren haal je weg?' : 'Welke keren wijzig je?'}
          </Txt>
        </View>
      }
    >
      <Group>
        {keren.map((k) => (
          <Option
            key={k}
            height={64}
            label={kerenNaam[k]}
            right={erbij[k]}
            onPress={() => {
              sluit()
              void meld(doe(k))
            }}
          />
        ))}
      </Group>
    </Sheet>
  )
}

function Zoek({ open: aan, begin }: { open: boolean; begin: string }) {
  const [woorden, zetWoorden] = useState('')
  const [vonds, zetVonds] = useState<Afspraak[] | null>(null)
  useEffect(() => {
    if (!aan) return
    zetWoorden(begin)
    zetVonds(null)
  }, [aan, begin])
  useEffect(() => {
    if (!aan || woorden.trim().length < 2) return zetVonds(null)
    let weg = false
    const klok = setTimeout(() => void zoek(woorden.trim()).then((l) => weg || zetVonds(l), () => weg || zetVonds([])), 200)
    return () => {
      weg = true
      clearTimeout(klok)
    }
  }, [aan, woorden])
  return (
    <Sheet open={aan} onClose={sluit} title="Zoeken" top={<Field value={woorden} onChangeText={zetWoorden} autoFocus={!begin} accessibilityLabel="Zoek in je agenda" placeholder="Naam, plek of persoon" returnKeyType="search" autoComplete="off" />}>
      <View style={{ minHeight: 320 }}>
        {!!vonds?.length && (
          <Group>
            {vonds.slice(0, 40).map((a) => (
              <Option
                key={a.sleutel}
                height={66}
                label={a.titel}
                lines={2}
                sub={`${hoofdletter(longDate(dagVan(a)))}${dagVan(a).slice(0, 4) === String(new Date().getFullYear()) ? '' : ` ${dagVan(a).slice(0, 4)}`}${a.heel ? '' : `, ${uur(minuten(a.begin))}`}`}
                onPress={() => {
                  toonDag(a)
                  void open(a)
                }}
              />
            ))}
          </Group>
        )}
        {vonds?.length === 0 && (
          <Txt color={color.soft} style={{ marginHorizontal: 4 }}>
            Niets gevonden.
          </Txt>
        )}
      </View>
    </Sheet>
  )
}

function Bronnen({ open: aan }: { open: boolean }) {
  const alle = useStore(agendas)
  const keuze = useKeuze()
  const groepen = (['Google Agenda', 'Outlook', 'Andere agenda’s'] as const).map((g) => [g, alle.filter((a) => a.groep === g)] as const).filter(([, l]) => l.length)
  const taken = keuze.taken ?? true
  return (
    <Sheet open={aan} onClose={sluit} title="Wat je ziet" footer={<Pill label="Klaar" onPress={sluit} />}>
      {groepen.map(([naam, lijst]) => (
        <Labeled key={naam} label={naam} hint={naam === 'Outlook' ? 'Outlook lees je hier alleen. Nieuwe afspraken gaan naar Google.' : undefined}>
          <Group>
            {lijst.map((a) => (
              <Switch key={a.id} label={a.naam} on={staatAan(a)} onPress={() => zetAan(a.id, !staatAan(a))} />
            ))}
          </Group>
        </Labeled>
      ))}
      <Labeled label="Uit je andere apps">
        <Group>
          <Switch label="Taken met een datum" on={taken} onPress={() => zetAan('taken', !taken)} />
        </Group>
      </Labeled>
      {!alle.some((a) => a.groep === 'Outlook') && (
        <Labeled label="Outlook" hint="Outlook geeft je werkagenda nog niet door. Ga in Outlook naar Instellingen, je werkaccount en zet Agenda’s synchroniseren aan. Sta toe dat Outlook bij je agenda mag. Staat die knop er niet of blijft hij uit, dan houdt je werk het waarschijnlijk tegen.">
          <Group>
            <Option label="Open Outlook" icon="door" onPress={() => openApp(OUTLOOK, 'Outlook')} />
          </Group>
        </Labeled>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  regel: { minHeight: 60, paddingVertical: 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 18 },
})
