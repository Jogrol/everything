import { shift, shortDate } from '@mini/shared/todos/dates'
import { useStore } from '@mini/shared/lib/store'
import { Chip, Group, Pill, Quiet, StepperRow, Switch } from '@mini/shared/ui/Buttons'
import { Field, Labeled, type FieldRef } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { font, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { tijden, type Concept } from '../agenda/bewerk'
import { duur, hoofdletter, minuten, tegelijk, uur } from '../agenda/dag'
import { begrepen, lees } from '../agenda/lezen'
import { herhaalNamen, type Herhaal } from '../agenda/regel'
import { agendas, leesTussen, staatAan } from '../agenda/stand'
import { bewaar, sluit, type Blad } from '../blad'
import { Maand } from './Maand'
import { useNu } from './useNu'

const MELDINGEN = [[null, 'Geen'], [10, '10 min'], [30, '30 min'], [60, '1 uur'], [1440, '1 dag']] as const

/** Toevoegen en wijzigen. Typ je er een dag of tijd bij, dan worden die overgenomen. */
export function Vorm({ open, blad: { concept, van } }: { open: boolean; blad: Extract<Blad, { soort: 'vorm' }> }) {
  const { vandaag } = useNu()
  const [c, zet] = useState(concept)
  const [tekst, zetTekst] = useState(concept.titel)
  const [gelezen, zetGelezen] = useState('')
  const [meer, zetMeer] = useState(false)
  const [maand, zetMaand] = useState<string | null>(null)
  const [botst, zetBotst] = useState('')
  const veld = useRef<FieldRef>(null)
  const schrijfbaar = useStore(agendas).filter((a) => a.schrijfbaar)
  const pas = (x: Partial<Concept>) => zet((nu) => ({ ...nu, ...x }))

  useEffect(() => {
    if (!open) return
    zet(concept)
    zetTekst(concept.titel)
    zetGelezen('')
    zetMeer(!!van)
    zetMaand(null)
    if (van || concept.titel) return
    const klok = setTimeout(() => veld.current?.focus(), 120)
    return () => clearTimeout(klok)
  }, [open, concept, van])

  // Sta je dan al ergens anders ingepland? Ook buiten wat er in beeld is.
  useEffect(() => {
    if (!open || c.heel) return zetBotst('')
    let weg = false
    const { begin, eind } = tijden(c)
    leesTussen(c.dag, c.dag).then(
      (l) => {
        const a = tegelijk(l.filter((x) => staatAan(x.agenda) && x.antwoord !== 'Nee'), begin, eind, van?.afspraak.sleutel)
        if (!weg) zetBotst(a ? `Tegelijk met ${a.titel}, ${uur(minuten(a.begin))} tot ${uur(minuten(a.eind))}` : '')
      },
      () => {},
    )
    return () => void (weg = true)
  }, [open, c, van])

  function typ(t: string) {
    zetTekst(t)
    // Bij wijzigen is het alleen een naam: "Dinsdag opruimen" mag geen dinsdag worden
    if (van) return pas({ titel: t })
    const g = lees(t, vandaag)
    const dag = g.dag ?? c.dag
    zetGelezen(begrepen(g, dag))
    pas({ titel: hoofdletter(g.titel), dag, ...(g.heel && { heel: true }), ...(g.begin !== undefined && { begin: g.begin, heel: false }), ...(g.duur && { duur: g.duur }) })
  }

  const kan = !!c.titel.trim()
  const klaar = () => kan && bewaar(c, van)
  const snel = Array.from({ length: 4 }, (_, i) => shift(vandaag, i))
  if (!snel.includes(c.dag)) snel.push(c.dag)
  const naam = (d: string) => (d === vandaag ? 'Vandaag' : d === shift(vandaag, 1) ? 'Morgen' : hoofdletter(shortDate(d)))
  const kies = (label: string, aan: boolean, doe: () => void) => <Chip key={label} label={label} on={aan} fill={color.agenda} ink={color.ink} onPress={doe} />

  return (
    <Sheet
      open={open}
      onClose={sluit}
      title={van ? 'Wijzig afspraak' : 'Nieuwe afspraak'}
      top={
        <View>
          <Field
            ref={veld}
            value={tekst}
            onChangeText={typ}
            onSubmitEditing={klaar}
            accessibilityLabel="Afspraak"
            placeholder="Eten met Noor vrijdag 19:00"
            autoComplete="off"
            returnKeyType="done"
            style={{ minHeight: 60, fontFamily: font(550), fontSize: 18 }}
          />
          {!!gelezen && (
            <Txt size={15} weight={550} color={color.agendaInkt} accessibilityLiveRegion="polite" style={{ marginTop: 10, marginHorizontal: 4 }}>
              {gelezen}
            </Txt>
          )}
        </View>
      }
      footer={<Pill label={van ? 'Bewaar' : 'Zet in agenda'} icon="vink" disabled={!kan} onPress={klaar} />}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={styles.dagen} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 1 }}>
        {snel.map((d) =>
          kies(naam(d), d === c.dag, () => {
            pas({ dag: d })
            zetGelezen('')
            zetMaand(null)
          }),
        )}
        {kies('Andere dag', !!maand, () => zetMaand(maand ? null : c.dag))}
      </ScrollView>
      {maand && (
        <Maand
          maand={maand}
          dag={c.dag}
          vandaag={vandaag}
          onMaand={zetMaand}
          onKies={(dag) => {
            pas({ dag })
            zetGelezen('')
            zetMaand(null)
          }}
        />
      )}
      <Group>
        <Switch label="Hele dag" on={c.heel} onPress={() => pas({ heel: !c.heel })} />
        {c.heel ? (
          <View style={styles.stap}>
            <StepperRow label="Duurt" value={c.dagen === 1 ? '1 dag' : `${c.dagen} dagen`} less={c.dagen > 1} more={c.dagen < 60} onStep={(s) => pas({ dagen: c.dagen + s })} />
          </View>
        ) : (
          [
            <View key="begint" style={styles.stap}>
              <StepperRow label="Begint" value={uur(c.begin)} less={c.begin > 0} more={c.begin < 1425} onStep={(s) => pas({ begin: Math.max(0, Math.min(1425, s > 0 ? Math.floor(c.begin / 15) * 15 + 15 : Math.ceil(c.begin / 15) * 15 - 15)) })} />
            </View>,
            <View key="duurt" style={styles.stap}>
              <StepperRow label="Duurt" value={duur(c.duur)} less={c.duur > 15} more={c.duur < 1440} onStep={(s) => pas({ duur: Math.max(15, c.duur + s * 15) })} />
            </View>,
          ]
        )}
      </Group>
      {!!botst && (
        <Txt size={15} weight={550} color={color.agendaInkt} style={{ marginHorizontal: 4, marginTop: -4 }}>
          {botst}
        </Txt>
      )}
      {!meer && <Quiet label="Plek, melding en herhalen" icon="neer" onPress={() => zetMeer(true)} style={{ alignSelf: 'flex-start' }} />}
      {meer && (
        <>
          <Field label="Waar" value={c.plek} onChangeText={(plek) => pas({ plek })} placeholder="Adres of plek" autoComplete="off" />
          <Labeled label="Melding">
            <View style={styles.keuzes}>
              {MELDINGEN.map(([m, label]) => kies(label, c.melding === m, () => pas({ melding: m })))}
              {concept.melding === 'anders' && kies('Zoals het was', c.melding === 'anders', () => pas({ melding: 'anders' }))}
              {typeof concept.melding === 'number' && !MELDINGEN.some(([m]) => m === concept.melding) && kies(duur(concept.melding), c.melding === concept.melding, () => pas({ melding: concept.melding }))}
            </View>
          </Labeled>
          <Labeled label="Herhalen">
            <View style={styles.keuzes}>
              {(Object.keys(herhaalNamen) as Herhaal[]).map((h) => kies(herhaalNamen[h], c.herhaal === h, () => pas({ herhaal: h })))}
              {concept.herhaal === 'anders' && kies('Zoals het was', c.herhaal === 'anders', () => pas({ herhaal: 'anders' }))}
            </View>
          </Labeled>
          {!van && schrijfbaar.length > 1 && (
            <Labeled label="In agenda">
              <View style={styles.keuzes}>{schrijfbaar.map((a) => kies(a.naam, c.agenda === a.id, () => pas({ agenda: a.id })))}</View>
            </Labeled>
          )}
          <Field label="Notitie" value={c.notitie} onChangeText={(notitie) => pas({ notitie })} placeholder="Wat je niet wilt vergeten" multiline style={{ minHeight: 74, fontSize: 16 }} />
        </>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  dagen: { flexGrow: 0, marginHorizontal: -20 },
  keuzes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stap: { paddingVertical: 8, paddingHorizontal: 18 },
})
