import { defineAction, Refusal, type AnyAction, type Call, type Done } from '@mini/shared/agent/define'
import { openApp } from '@mini/shared/lib/apps'
import { isoDate, longDate, parseIso, shift } from '@mini/shared/todos/dates'
import { antwoord, blanco, conceptVan, Kan, kerenVoor, verwijder, voegToe, wijzig, type Concept, type Gedaan, type Keren } from './agenda/bewerk'
import { dagVan, minuten, tegelijk, uur, wanneer, type Afspraak } from './agenda/dag'
import { herhaalNamen, inWoorden, type Herhaal } from './agenda/regel'
import { agendas, begin, dag, leesTussen, mislukt, staatAan, toegang, vind, zetAan, zichtbaar, zoek } from './agenda/stand'
import { telefoon } from './agenda/telefoon'
import type { Antwoord } from './agenda/vormen'
import { blad, eenDag, gaNaar, kiesAlles, kiesEenDag, maand, nieuw, open, sluit, toonDag } from './blad'

/** Alles wat je in Agenda kunt doen, voor Claude. Roept dezelfde functies aan als de knoppen. */

const LEES_DICHT = 'Gebruik dan de Google Calendar-koppeling als je die hebt. Afspraken uit Outlook zie je alleen via deze app.'
const ZET_DICHT = 'Doe het dan met de Google Calendar-koppeling als je die hebt: dat is dezelfde agenda. De app haalt dit verzoek later niet alsnog in.'
const SLEUTEL = { type: 'string', description: 'Het id van de afspraak, zoals bekijk, zoek of voeg_toe het gaf' } as const
const DAG = { type: 'string', description: 'Datum als JJJJ-MM-DD' } as const
const KEREN = { type: 'string', options: ['deze', 'later', 'alle'], optional: true, description: 'Alleen nodig als de afspraak zich herhaalt: alleen deze keer, deze en alles erna, of alle keren. Vraag het als het niet duidelijk is.' } as const

const isDag = (d: string) => {
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || isoDate(parseIso(d)) !== d) throw new Refusal(`${d} is geen datum. Schrijf hem als JJJJ-MM-DD.`)
  return d
}
const isTijd = (t: string) => {
  const m = t.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/)
  if (!m) throw new Refusal(`${t} is geen tijd. Schrijf hem als UU:MM.`)
  return Number(m[1]) * 60 + Number(m[2])
}

const voorClaude = (a: Afspraak) => ({
  id: a.sleutel,
  titel: a.titel,
  wanneer: wanneer(a),
  datum: dagVan(a),
  ...(a.heel ? { hele_dag: true } : { begin: uur(minuten(a.begin)), eind: uur(minuten(a.eind)) }),
  ...(a.plek && { plek: a.plek }),
  agenda: a.agenda.groep === 'Outlook' ? `${a.agenda.naam} (Outlook)` : a.agenda.naam,
  ...(a.herhaalt && { herhaalt: true }),
  ...(a.uitnodiging && { uitnodiging: a.antwoord ?? 'nog geen antwoord' }),
  ...(!a.magWijzigen && { alleen_lezen: true }),
})

/** Elke actie heeft de agenda nodig, en een reden van de app wordt een gewone zin. */
const met =
  <S>(doe: (input: S, call: Call) => Promise<Done>) =>
  async (input: S, call: Call) => {
    if (toegang.get() !== 'ja') await begin()
    if (toegang.get() !== 'ja') throw new Refusal('Agenda mag nog niet in de agenda van de telefoon kijken. Die toegang geeft de gebruiker één keer zelf in de app.')
    try {
      return await doe(input, call)
    } catch (e) {
      if (e instanceof Refusal) throw e
      if (e instanceof Kan) throw new Refusal(e.message)
      mislukt('opdracht mislukt')(e)
      throw new Refusal('De agenda van de telefoon nam dit niet aan.')
    }
  }

/** Te laat uitgevoerd staat het er misschien dubbel: Claude deed het intussen zelf via Google. */
const opTijd = ({ late }: Call) => {
  if (late) throw new Refusal('De app was dicht toen dit gevraagd werd. Het is niet uitgevoerd.')
}

async function pak(id: string) {
  const a = await vind(id)
  if (!a || !staatAan(a.agenda)) throw new Refusal('Deze afspraak bestaat niet (meer). Zoek hem opnieuw op.')
  return a
}

const klaar = (g: Gedaan, said: string, result: object = {}): Done => ({ result: { gedaan: true, ...result }, said, ...(g.terug && { back: { label: 'Zet terug', run: g.terug } }) })

/** Laat de dag zien, of de hele week of maand eromheen, en onthoudt waar je was. */
function ga(iso: string, toon = kiesEenDag) {
  const [was, wasEenDag] = [dag.get(), eenDag.get()]
  sluit()
  toon(iso)
  return { label: 'Terug', run: () => (sluit(), (wasEenDag ? kiesEenDag : kiesAlles)(was)) } as const
}

const bekijk = defineAction({
  name: 'bekijk',
  description:
    'Geeft de afspraken van een dag of periode, uit Google Agenda en Outlook samen. Gebruik dit voor "wat staat er vandaag", "ben ik dinsdag vrij" en om het id van een afspraak te vinden. Wat de gebruiker in de app heeft uitgezet, staat er niet bij.',
  input: { van: { ...DAG, optional: true, description: 'Eerste dag als JJJJ-MM-DD. Weglaten betekent vandaag.' }, tot: { ...DAG, optional: true, description: 'Laatste dag, hoogstens 62 dagen later. Weglaten betekent alleen de eerste dag.' } },
  readOnly: true,
  whenClosed: LEES_DICHT,
  run: met(async ({ van, tot }) => {
    const eerste = van ? isDag(van) : isoDate(new Date())
    const laatste = tot ? isDag(tot) : eerste
    if (laatste < eerste || laatste > shift(eerste, 62)) throw new Refusal('Kies een periode van hoogstens 62 dagen.')
    return { result: { vandaag: isoDate(new Date()), nu: uur(minuten(Date.now())), afspraken: zichtbaar(await leesTussen(eerste, laatste)).sort((a, b) => a.begin - b.begin).map(voorClaude) } }
  }),
})

const zoekActie = defineAction({
  name: 'zoek',
  description: 'Zoekt afspraken op naam, plek of persoon, van twee jaar terug tot twee jaar vooruit, en laat het resultaat in de app zien. Van een reeks komt alleen de eerstvolgende keer.',
  input: { woorden: { type: 'string', description: 'Waar naar gezocht wordt' } },
  readOnly: true,
  whenClosed: LEES_DICHT,
  run: met(async ({ woorden }, { late }) => {
    const gevonden = await zoek(woorden)
    if (!late) blad.set({ soort: 'zoek', woorden })
    return { result: { gevonden: gevonden.slice(0, 30).map(voorClaude), totaal: gevonden.length }, said: `zocht naar ${woorden}`, back: { label: 'Terug', run: sluit } }
  }),
})

const toonDagActie = defineAction({
  name: 'toon_dag',
  description: 'Laat in de app een dag zien, of alle afspraken van de hele week of maand waar die dag in valt.',
  input: { datum: DAG, weergave: { type: 'string', options: ['week', 'maand'], optional: true, description: 'Weglaten houdt wat er staat' }, alles: { type: 'boolean', optional: true, description: 'Waar: de lijst toont alles van die week of maand. Weglaten toont alleen de dag zelf.' } },
  run: met(async ({ datum, weergave, alles }) => {
    const was = maand.get()
    const terug = ga(isDag(datum), alles ? kiesAlles : kiesEenDag)
    if (weergave) maand.set(weergave === 'maand')
    return { result: { open: datum }, said: alles ? `opende de ${maand.get() ? 'maand' : 'week'} van ${longDate(datum)}` : `opende ${longDate(datum)}`, back: { label: 'Terug', run: () => (maand.set(was), terug.run()) } }
  }),
})

const openActie = defineAction({
  name: 'open_afspraak',
  description: 'Opent een afspraak in de app en geeft alles wat erbij staat: met wie, notitie, melding en hoe hij zich herhaalt.',
  input: { id: SLEUTEL },
  run: met(async ({ id }) => {
    const a = await pak(id)
    const terug = ga(dagVan(a))
    await open(a)
    const bron = await telefoon.bron(a.id)
    return {
      result: {
        ...voorClaude(a),
        notitie: a.notitie || undefined,
        videogesprek: a.gesprek ?? undefined,
        met: bron?.gasten.map((g) => g.naam || g.adres).filter(Boolean),
        meldingen_minuten_vooraf: bron?.meldingen,
        herhaalt: bron?.regel && a.herhaalt ? inWoorden(bron.regel) : undefined,
        kan_voor: bron && a.magWijzigen ? kerenVoor(a, bron) : undefined,
      },
      said: `opende ${a.titel}`,
      back: terug,
    }
  }),
})

const velden = {
  plek: { type: 'string', optional: true, description: 'Adres of plek' },
  notitie: { type: 'string', optional: true, description: 'Notitie bij de afspraak' },
  duur_minuten: { type: 'number', min: 5, max: 1440, optional: true, description: 'Hoe lang het duurt. Weglaten bij iets nieuws betekent een uur.' },
  hele_dag: { type: 'boolean', optional: true, description: 'Zonder tijd' },
  dagen: { type: 'number', min: 1, max: 60, optional: true, description: 'Bij een hele dag: hoeveel dagen' },
  melding_minuten: { type: 'number', min: -1, max: 40320, optional: true, description: 'Zoveel minuten vooraf een melding; -1 voor geen. Weglaten bij iets nieuws betekent 10.' },
  herhalen: { type: 'string', options: Object.keys(herhaalNamen) as Herhaal[], optional: true, description: 'Hoe vaak het terugkomt' },
} as const

interface Gevraagd {
  titel?: string
  datum?: string
  begin?: string
  plek?: string
  notitie?: string
  duur_minuten?: number
  hele_dag?: boolean
  dagen?: number
  melding_minuten?: number
  herhalen?: Herhaal
}
const vul = (c: Concept, v: Gevraagd): Concept => ({
  ...c,
  ...(v.titel && { titel: v.titel }),
  ...(v.datum && { dag: isDag(v.datum) }),
  ...(v.begin && { begin: isTijd(v.begin), heel: false }),
  ...(v.hele_dag !== undefined && { heel: v.hele_dag }),
  ...(v.duur_minuten && { duur: Math.round(v.duur_minuten) }),
  ...(v.dagen && { dagen: Math.round(v.dagen) }),
  ...(v.plek !== undefined && { plek: v.plek }),
  ...(v.notitie !== undefined && { notitie: v.notitie }),
  ...(v.melding_minuten !== undefined && { melding: v.melding_minuten < 0 ? null : Math.round(v.melding_minuten) }),
  ...(v.herhalen && { herhaal: v.herhalen }),
})

/** Zoekt na het bewaren op hoe het er nu staat, zodat Claude met het goede id verder kan. */
async function nuStaatEr(c: Concept) {
  const a = (await leesTussen(c.dag, c.dag)).find((x) => x.titel === c.titel.trim() && dagVan(x) === c.dag && (x.heel || minuten(x.begin) === c.begin))
  return a && voorClaude(a)
}

const voegToeActie = defineAction({
  name: 'voeg_toe',
  description: 'Zet een nieuwe afspraak in de Google Agenda van de gebruiker en laat die dag zien. Kan niet in Outlook.',
  input: {
    titel: { type: 'string', description: 'Naam van de afspraak' },
    datum: DAG,
    begin: { type: 'string', optional: true, description: 'Begintijd als UU:MM. Weglaten mag alleen bij een hele dag.' },
    ...velden,
    agenda: { type: 'string', optional: true, description: 'Naam van de agenda. Weglaten betekent de agenda die de gebruiker gewoonlijk kiest.' },
  },
  whenClosed: ZET_DICHT,
  run: met(async ({ agenda, ...v }, call) => {
    opTijd(call)
    if (!v.begin && !v.hele_dag) throw new Refusal('Hoe laat begint het? Geef begin, of hele_dag.')
    const c = vul(blanco(isDag(v.datum)), v)
    if (agenda) {
      const kan = agendas.get().filter((a) => a.schrijfbaar)
      const gekozen = kan.find((a) => a.naam.toLowerCase() === agenda.toLowerCase()) ?? kan.find((a) => a.naam.toLowerCase().includes(agenda.toLowerCase()))
      if (!gekozen) throw new Refusal(`Er is geen agenda "${agenda}" waar iets in kan. Wel: ${kan.map((a) => a.naam).join(', ')}.`)
      c.agenda = gekozen.id
    }
    const { begin: van, eind } = { begin: parseIso(c.dag).setHours(0, c.begin, 0, 0), eind: parseIso(c.dag).setHours(0, c.begin + c.duur, 0, 0) }
    const ook = c.heel ? null : tegelijk(zichtbaar(await leesTussen(c.dag, c.dag)), van, eind)
    ga(c.dag)
    const g = await voegToe(c)
    return klaar(g, `zette ${c.titel} in je agenda`, { afspraak: await nuStaatEr(c), ...(ook && { tegelijk_met: voorClaude(ook) }) })
  }),
})

const wijzigActie = defineAction({
  name: 'wijzig',
  description: 'Wijzigt een afspraak in Google Agenda: andere tijd, dag, naam, plek, melding of herhaling. Geef alleen wat anders wordt. Afspraken uit Outlook zijn hier alleen te lezen.',
  input: {
    id: SLEUTEL,
    titel: { type: 'string', optional: true, description: 'Nieuwe naam' },
    datum: { ...DAG, optional: true, description: 'Nieuwe datum als JJJJ-MM-DD' },
    begin: { type: 'string', optional: true, description: 'Nieuwe begintijd als UU:MM' },
    ...velden,
    keren: KEREN,
  },
  whenClosed: ZET_DICHT,
  run: met(async ({ id, keren, ...v }, call) => {
    opTijd(call)
    const a = await pak(id)
    const bron = await telefoon.bron(a.id)
    if (!bron) throw new Refusal('Deze afspraak bestaat niet meer.')
    const c = vul(conceptVan(a, bron), v)
    const g = await wijzig(a, c, kies(a, kerenVoor(a, bron, c), keren))
    ga(c.dag)
    const tijd = c.begin !== minuten(a.begin) && !c.heel ? ` naar ${uur(c.begin)}` : c.dag !== dagVan(a) ? ` naar ${longDate(c.dag)}` : ''
    return klaar(g, tijd ? `verzette ${a.titel}${tijd}` : `wijzigde ${a.titel}`, { afspraak: await nuStaatEr(c) })
  }),
})

/** Zonder keuze nooit zomaar een hele reeks. */
function kies(a: Afspraak, kan: Keren[], keren?: Keren): Keren {
  if (!a.herhaalt) return 'deze'
  if (!keren) {
    if (kan.length === 1) return kan[0]!
    throw new Refusal(`${a.titel} herhaalt zich. Geef bij keren: ${kan.join(', ')}.`)
  }
  return keren
}

const verwijderActie = defineAction({
  name: 'verwijder',
  description: 'Haalt een afspraak uit Google Agenda. De gebruiker kan het op het scherm nog even terugzetten.',
  input: { id: SLEUTEL, keren: KEREN },
  destructive: true,
  whenClosed: ZET_DICHT,
  run: met(async ({ id, keren }, call) => {
    opTijd(call)
    const a = await pak(id)
    const bron = await telefoon.bron(a.id)
    const k = kies(a, bron ? kerenVoor(a, bron) : ['deze'], keren)
    ga(dagVan(a))
    return klaar(await verwijder(a, k), k === 'deze' ? `haalde ${a.titel} weg` : `haalde ${a.titel} ${k === 'alle' ? 'helemaal' : 'vanaf deze dag'} weg`)
  }),
})

const antwoordActie = defineAction({
  name: 'antwoord',
  description: 'Beantwoordt een uitnodiging in Google Agenda. Wie uitnodigde krijgt het antwoord te zien.',
  input: { id: SLEUTEL, antwoord: { type: 'string', options: ['Ja', 'Misschien', 'Nee'] as readonly Antwoord[], description: 'Komt de gebruiker?' } },
  whenClosed: ZET_DICHT,
  run: met(async ({ id, antwoord: keuze }, call) => {
    opTijd(call)
    const a = await pak(id)
    ga(dagVan(a))
    return klaar(await antwoord(a, keuze), `antwoordde ${keuze.toLowerCase()} op ${a.titel}`)
  }),
})

const formulier = defineAction({
  name: 'open_formulier',
  description: 'Opent het formulier voor een nieuwe afspraak, zodat de gebruiker het zelf invult. Weet je al wat erin moet, gebruik dan voeg_toe.',
  input: { datum: { ...DAG, optional: true }, begin: { type: 'string', optional: true, description: 'Begintijd als UU:MM' } },
  run: met(async ({ datum, begin: om }) => {
    nieuw(datum ? isDag(datum) : undefined, om ? isTijd(om) : undefined)
    return { result: { open: 'formulier' }, said: 'opende een nieuwe afspraak', back: { label: 'Terug', run: sluit } }
  }),
})

const ganaar = defineAction({
  name: 'ga_naar',
  description: 'Opent de route naar de plek van een afspraak in de kaarten-app, of het videogesprek als dat erbij staat.',
  input: { id: SLEUTEL },
  run: met(async ({ id }, call) => {
    opTijd(call)
    const a = await pak(id)
    if (!a.plek && !a.gesprek) throw new Refusal(`Bij ${a.titel} staat geen plek.`)
    toonDag(a)
    gaNaar(a)
    return { result: { geopend: a.gesprek ? 'videogesprek' : a.plek }, said: a.gesprek ? `opende het gesprek van ${a.titel}` : `opende de route naar ${a.plek}` }
  }),
})

const bronnen = defineAction({
  name: 'kies_agendas',
  description: 'Zet een agenda (van Google of Outlook) of de taken in beeld of uit beeld, en geeft wat er aan en uit staat. Zonder naam alleen kijken. Verandert niets in Google of Outlook zelf.',
  input: { naam: { type: 'string', optional: true, description: 'Naam van de agenda, of "taken"' }, aan: { type: 'boolean', optional: true, description: 'In beeld of niet' } },
  run: met(async ({ naam, aan }) => {
    const nu = () => agendas.get().map((a) => ({ naam: a.naam, van: a.groep, aan: staatAan(a), iets_in_zetten: a.schrijfbaar }))
    if (!naam || aan === undefined) {
      blad.set({ soort: 'bronnen' })
      return { result: nu(), said: 'opende wat je ziet', back: { label: 'Terug', run: sluit } }
    }
    const taken = naam.toLowerCase() === 'taken'
    const a = agendas.get().find((x) => x.naam.toLowerCase() === naam.toLowerCase())
    if (!a && !taken) throw new Refusal(`Die agenda is er niet. Wel: ${agendas.get().map((x) => x.naam).join(', ')} en taken.`)
    zetAan(a?.id ?? 'taken', aan)
    return { result: nu(), said: `zette ${a?.naam ?? 'taken'} ${aan ? 'in' : 'uit'} beeld`, back: { label: 'Zet terug', run: () => zetAan(a?.id ?? 'taken', !aan) } }
  }),
})

const taken = defineAction({
  name: 'open_taken',
  description: 'Springt van Agenda naar de app Taken.',
  input: {},
  run: async () => {
    openApp('taken')
    return { result: { open: 'Taken' } }
  },
})

export const acties: readonly AnyAction[] = [bekijk, zoekActie, toonDagActie, openActie, voegToeActie, wijzigActie, verwijderActie, antwoordActie, formulier, ganaar, bronnen, taken]
