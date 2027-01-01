import { haptic } from '@mini/shared/lib/platform'
import { createStore } from '@mini/shared/lib/store'
import { isoDate, parseIso, shift, shortDate } from '@mini/shared/todos/dates'
import { AppState } from 'react-native'
import { dagVan, minuten, type Afspraak, type Agenda } from './dag'
import { maakRegel, opDagVan, schuifbaar, stopVoor, vervolg, welkeKeuze, type Herhaal } from './regel'
import { agendas, mislukt, verborgen, ververs } from './stand'
import { telefoon } from './telefoon'
import { antwoorden, VERVALLEN, type Antwoord, type Bron, type Velden } from './vormen'

/** Afspraken maken, wijzigen en weghalen. Knoppen en Claude gebruiken allebei dit. */

/** Een afspraak zoals hij in het formulier staat. */
export interface Concept {
  titel: string
  dag: string
  heel: boolean
  /** Minuten na middernacht. */
  begin: number
  duur: number
  /** Bij een hele dag: hoeveel dagen. */
  dagen: number
  plek: string
  notitie: string
  /** Minuten vooraf, `null` voor geen; `anders`: er staan er meer, en die blijven zo. */
  melding: number | null | 'anders'
  /** `anders`: een ritme dat hier niet te kiezen is, en dat zo blijft. */
  herhaal: Herhaal | 'anders'
  agenda: string
}
export type Keren = 'deze' | 'later' | 'alle'
export interface Gedaan {
  /** Voor op de melding. */
  tekst: string
  terug?: () => Promise<void>
}

/** Een reden die je zo kunt laten zien. */
export class Kan extends Error {}

const AGENDA = 'agenda:laatste'
/** Waar iets nieuws in komt: wat je het laatst koos, en anders je eigen agenda van Google. */
export function standaardAgenda(): Agenda | null {
  const kan = agendas.get().filter((a) => a.schrijfbaar)
  return kan.find((a) => a.id === localStorage.getItem(AGENDA)) ?? kan.find((a) => a.hoofd) ?? kan[0] ?? null
}

export const blanco = (dag: string, begin = 19 * 60): Concept => ({
  titel: '', dag, heel: false, begin, duur: 60, dagen: 1, plek: '', notitie: '', melding: 10, herhaal: 'nooit', agenda: standaardAgenda()?.id ?? '',
})

/** Het eerste hele uur dat nog komt, of 9 uur op een andere dag. */
export const volgendUur = (dag: string, nu = new Date()) => (dag === isoDate(nu) ? Math.min(23 * 60, (nu.getHours() + 1) * 60) : 9 * 60)

const dagenTussen = (van: string, tot: string) => Math.round((parseIso(tot).getTime() - parseIso(van).getTime()) / 86400000)

export function conceptVan(a: Afspraak, bron: Bron): Concept {
  return {
    titel: a.titel,
    dag: dagVan(a),
    heel: a.heel,
    begin: a.heel ? 19 * 60 : minuten(a.begin),
    duur: a.heel ? 60 : Math.round((a.eind - a.begin) / 60000),
    dagen: a.heel ? Math.max(1, dagenTussen(dagVan(a), isoDate(new Date(a.eind)))) : 1,
    plek: a.plek,
    notitie: a.notitie,
    melding: bron.meldingen.length > 1 ? 'anders' : (bron.meldingen[0] ?? null),
    herhaal: a.uitReeks ? 'nooit' : bron.losseDagen ? 'anders' : (welkeKeuze(bron.regel, parseIso(dagVan(a)).getDay()) ?? 'anders'),
    agenda: a.agenda.id,
  }
}

const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
/** Begin en eind, zoals de telefoon ze wil. */
export function tijden(c: Pick<Concept, 'dag' | 'heel' | 'begin' | 'duur' | 'dagen'>) {
  if (c.heel) return { begin: utc(c.dag), eind: utc(shift(c.dag, c.dagen)), heel: true, zone: 'UTC' }
  const begin = parseIso(c.dag).setHours(0, c.begin, 0, 0)
  return { begin, eind: begin + c.duur * 60000, heel: false, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }
}
type Tijden = ReturnType<typeof tijden>
const alsDuur = (t: Tijden) => (t.heel ? `P${Math.round((t.eind - t.begin) / 86400000)}D` : `P${Math.round((t.eind - t.begin) / 1000)}S`)
/** Een reeks heeft een duur, een losse afspraak een eind. */
const metRegel = (t: Tijden, regel: string | null) => ({ begin: t.begin, heel: t.heel, zone: t.zone, regel, ...(regel ? { eind: null, duur: alsDuur(t) } : { eind: t.eind, duur: null }) })
/** De tijd zoals die er stond. Het begin moet mee, ook als alleen de regel wijzigt: anders rekent Android de keren niet opnieuw uit. */
const tijdVan = (b: Bron, regel = b.regel): Velden => ({ begin: b.begin, heel: b.heel, zone: b.zone ?? 'UTC', regel, eind: regel ? null : b.eind, duur: regel ? b.duur : null })
const tekstVan = (c: Concept) => ({ titel: c.titel.trim(), plek: c.plek.trim() || null, notitie: c.notitie.trim() || null })
/** De notitie alleen als je hem wijzigde, want in beeld staat hij zonder opmaak. */
const tekstAnders = (c: Concept, oud: Concept): Velden => {
  const { notitie, ...rest } = tekstVan(c)
  return { ...rest, ...(c.notitie.trim() === oud.notitie.trim() ? {} : { notitie }) }
}
const meldingen = (m: number | null) => (m === null ? [] : [m])

const klaar = async (gedaan: Gedaan): Promise<Gedaan> => {
  await ververs()
  const { terug } = gedaan
  return { tekst: gedaan.tekst, terug: terug && (() => terug().catch(mislukt('terugzetten mislukt')).then(ververs)) }
}

export async function voegToe(c: Concept): Promise<Gedaan> {
  const agenda = agendas.get().find((a) => a.id === c.agenda && a.schrijfbaar) ?? standaardAgenda()
  if (!agenda) throw new Kan('Er is geen agenda van Google waar dit in kan.')
  if (!c.titel.trim()) throw new Kan('Geef de afspraak een naam.')
  const regel = c.herhaal === 'anders' ? null : maakRegel(c.herhaal)
  const id = await telefoon.maak({ agenda: agenda.id, ...tekstVan(c), ...metRegel(tijden(c), regel) }, c.melding === 'anders' ? [] : meldingen(c.melding))
  localStorage.setItem(AGENDA, agenda.id)
  haptic('success')
  return klaar({ tekst: `${c.titel.trim()} staat op ${shortDate(c.dag)}`, terug: () => telefoon.haalWeg(id) })
}

const tijdAnders = (c: Concept, oud: Concept) => c.dag !== oud.dag || c.heel !== oud.heel || (c.heel ? c.dagen !== oud.dagen : c.begin !== oud.begin || c.duur !== oud.duur)
export const isAnders = (c: Concept, oud: Concept) => tijdAnders(c, oud) || (['titel', 'plek', 'notitie', 'melding', 'herhaal'] as const).some((k) => c[k] !== oud[k])

/** Voor welke keren je deze wijziging kunt maken. Eén keuze of geen reeks: dan hoeft niemand iets te vragen. */
export function kerenVoor(a: Afspraak, bron: Bron, c?: Concept): Keren[] {
  if (!a.herhaalt) return ['deze']
  if (bron.losseDagen || !bron.regel) return ['deze']
  const oud = c && conceptVan(a, bron)
  if (oud && c.herhaal !== oud.herhaal) return a.moment === bron.begin ? ['alle'] : ['later', 'alle']
  // Valt een reeks op meer dagen, dan kan alleen deze ene keer naar een andere dag
  if (oud && c.dag !== oud.dag && !schuifbaar(bron.regel)) return ['deze']
  return a.moment === bron.begin ? ['deze', 'alle'] : ['deze', 'later', 'alle']
}

export async function wijzig(a: Afspraak, c: Concept, keren: Keren): Promise<Gedaan> {
  const bron = await telefoon.bron(a.id)
  if (!bron || !a.magWijzigen) throw new Kan(bron ? `${a.titel} kun je hier alleen lezen.` : 'Deze afspraak bestaat niet meer.')
  if (!c.titel.trim()) throw new Kan('Geef de afspraak een naam.')
  const kan = kerenVoor(a, bron, c)
  if (!kan.includes(keren)) throw new Kan(kan[0] === 'deze' ? 'Dit kan alleen voor deze ene keer.' : 'Dit kan niet voor alleen deze keer.')
  const oud = conceptVan(a, bron)
  const nieuw = tijden(c)
  const tijdOm = tijdAnders(c, oud)
  const meldOm = c.melding !== oud.melding && c.melding !== 'anders'
  const herinner = (id: string) => (meldOm ? telefoon.herinner(id, meldingen(c.melding as number | null)) : Promise.resolve())
  const tekst = `${c.titel.trim()} is gewijzigd`
  haptic()

  if (!a.herhaalt) {
    const regel = c.herhaal === 'anders' ? bron.regel : maakRegel(c.herhaal)
    const om = tijdOm || c.herhaal !== oud.herhaal
    await telefoon.wijzig(a.id, { ...tekstAnders(c, oud), ...(om && metRegel(nieuw, regel)) })
    await herinner(a.id)
    return klaar({ tekst, terug: () => zetTerug(a.id, bron, om, meldOm) })
  }

  if (keren === 'deze') {
    const id = await telefoon.maakLos(a.id, a.moment, { ...tekstAnders(c, oud), begin: nieuw.begin, heel: nieuw.heel, zone: nieuw.zone, duur: alsDuur(nieuw) })
    await herinner(id)
    return klaar({
      tekst,
      // De losse keer blijft bestaan, maar staat weer waar hij stond
      async terug() {
        await telefoon.wijzig(id, { titel: bron.titel ?? '', plek: bron.plek, notitie: bron.notitie, ...metRegel(tijden(oud), null) })
        if (meldOm) await telefoon.herinner(id, bron.meldingen)
      },
    })
  }

  const gekozen = c.herhaal === oud.herhaal || c.herhaal === 'anders' ? (c.dag === oud.dag ? bron.regel! : opDagVan(bron.regel!, parseIso(c.dag).getDay())) : maakRegel(c.herhaal)
  if (keren === 'later' && a.moment !== bron.begin) {
    const eerder = (await telefoon.lees(bron.begin, a.moment - 1)).filter((k) => k.id === a.id && k.begin < a.moment).length
    await telefoon.wijzig(a.id, tijdVan(bron, stopVoor(bron.regel!, a.moment, a.heel)))
    const regel = gekozen && c.herhaal === oud.herhaal ? vervolg(gekozen, eerder) : gekozen
    const id = await telefoon.maak(
      { agenda: a.agenda.id, ...tekstVan(c), ...(c.notitie.trim() === oud.notitie.trim() && { notitie: bron.notitie }), ...metRegel(nieuw, regel) },
      c.melding === 'anders' ? bron.meldingen : meldingen(c.melding),
    )
    return klaar({
      tekst,
      async terug() {
        await telefoon.haalWeg(id)
        await telefoon.wijzig(a.id, tijdVan(bron))
      },
    })
  }

  // De hele reeks: schuif het begin evenveel dagen op als deze keer
  const om = tijdOm || c.herhaal !== oud.herhaal
  const eersteDag = bron.heel ? new Date(bron.begin).toISOString().slice(0, 10) : isoDate(new Date(bron.begin))
  const dag = shift(eersteDag, dagenTussen(oud.dag, c.dag))
  await telefoon.wijzig(a.id, { ...tekstAnders(c, oud), ...(om && metRegel(tijden({ ...c, dag }), gekozen)) })
  await herinner(a.id)
  return klaar({ tekst, terug: () => zetTerug(a.id, bron, om, meldOm) })
}

async function zetTerug(id: string, b: Bron, tijd: boolean, melding: boolean) {
  await telefoon.wijzig(id, {
    titel: b.titel ?? '',
    plek: b.plek,
    notitie: b.notitie,
    ...(tijd && tijdVan(b)),
  })
  if (melding) await telefoon.herinner(id, b.meldingen)
}

/** Zo lang is iets weg te houden zonder het echt weg te halen: net langer dan de melding staat. */
const WACHT = 7500
interface Wacht {
  doe: () => Promise<void>
  klok: ReturnType<typeof setTimeout>
}
const wacht = createStore<Wacht | null>(null)

/** Haalt nu echt weg wat nog op "Zet terug" wachtte. */
export async function maakAf() {
  const w = wacht.get()
  if (!w) return
  wacht.set(null)
  clearTimeout(w.klok)
  await w.doe().catch(mislukt('weghalen mislukt'))
  await ververs()
  if (!wacht.get()) verborgen.set(null)
}
AppState.addEventListener('change', (stand) => stand === 'background' && void maakAf())

/**
 * Een afspraak met gasten die echt weg is, komt niet heel terug. Daarom is hij eerst alleen uit beeld,
 * en gaat hij weg als de melding verdwijnt of je de app verlaat. Staat de app niet voor, dan gaat het meteen.
 */
export async function verwijder(a: Afspraak, keren: Keren): Promise<Gedaan> {
  await maakAf()
  const bron = await telefoon.bron(a.id)
  if (!bron) throw new Kan('Deze afspraak bestaat niet meer.')
  if (!a.magWijzigen) throw new Kan(`${a.titel} kun je hier alleen lezen.`)
  const kan = kerenVoor(a, bron)
  if (!kan.includes(keren)) throw new Kan('Dit kan alleen voor deze ene keer.')
  const deze = !a.herhaalt || keren === 'deze'
  const later = !deze && keren === 'later' && a.moment !== bron.begin
  const doe = async () => {
    if (a.uitReeks) await telefoon.wijzig(a.id, { stand: VERVALLEN })
    else if (!a.herhaalt) await telefoon.haalWeg(a.id)
    else if (deze) await telefoon.maakLos(a.id, a.moment, { stand: VERVALLEN })
    else if (later) await telefoon.wijzig(a.id, tijdVan(bron, stopVoor(bron.regel!, a.moment, a.heel)))
    else await telefoon.haalWeg(a.id)
  }
  const tekst = deze ? (a.herhaalt ? `${a.titel} op ${shortDate(dagVan(a))} is verwijderd` : `${a.titel} is verwijderd`) : later ? `${a.titel} stopt vanaf ${shortDate(dagVan(a))}` : `${a.titel} is helemaal weg`
  haptic()
  if (AppState.currentState !== 'active') {
    await doe()
    return klaar({ tekst })
  }
  verborgen.set(() => (x: Afspraak) => x.id === a.id && (deze ? x.moment === a.moment : !later || x.moment >= a.moment))
  const deel: Wacht = { doe, klok: setTimeout(() => void maakAf(), WACHT) }
  wacht.set(deel)
  return {
    tekst,
    async terug() {
      if (wacht.get() !== deel) return
      clearTimeout(deel.klok)
      wacht.set(null)
      verborgen.set(null)
    },
  }
}

export async function antwoord(a: Afspraak, keuze: Antwoord): Promise<Gedaan> {
  if (!a.uitnodiging) throw new Kan(`Bij ${a.titel} valt hier niets te antwoorden.`)
  haptic('success')
  await telefoon.antwoord(a.id, antwoorden[keuze])
  const was = a.antwoord ? antwoorden[a.antwoord] : 3
  return klaar({ tekst: { Ja: `Je komt naar ${a.titel}`, Misschien: `Je komt misschien naar ${a.titel}`, Nee: `Je komt niet naar ${a.titel}` }[keuze], terug: () => telefoon.antwoord(a.id, was) })
}
