import { record } from '@mini/shared/lib/log'
import { createStore, useStore } from '@mini/shared/lib/store'
import { isoDate, shift } from '@mini/shared/todos/dates'
import { dagBegin, maakAfspraak, maakAgenda, type Afspraak, type Agenda } from './dag'
import { telefoon } from './telefoon'
import type { RuweKeer } from './vormen'

/** Wat de app van de telefoon weet. Alles wordt vers gelezen; er staat hier geen eigen kopie van je agenda. */
export type Toegang = 'onbekend' | 'ja' | 'nee' | 'nooit'
export const toegang = createStore<Toegang>('onbekend')
/** Pas waar als de agenda's een keer gelezen zijn. */
export const gelezen = createStore(false)
/** De laatste keer lezen mislukte, ook na nog een poging. Wat er al stond, blijft staan. */
export const leesfout = createStore(false)
export const agendas = createStore<Agenda[]>([])
export const afspraken = createStore<Afspraak[]>([])
/** De dag waar je naar kijkt. */
export const dag = createStore(isoDate(new Date()))

// Wat je zelf aan of uit zette; de rest volgt Google Agenda en Outlook
const KEUZE = 'agenda:zichtbaar'
const keuze = createStore<Record<string, boolean>>(JSON.parse(localStorage.getItem(KEUZE) ?? '{}'))
export const staatAan = (a: Agenda) => keuze.get()[a.id] ?? !a.eerstUit
export function zetAan(id: string, aan: boolean) {
  keuze.set((nu) => ({ ...nu, [id]: aan }))
  localStorage.setItem(KEUZE, JSON.stringify(keuze.get()))
}
export const useKeuze = () => useStore(keuze)

/** Net weggehaald, maar nog terug te zetten: dat is al uit beeld. */
export const verborgen = createStore<((a: Afspraak) => boolean) | null>(null)

/** Wat je nu ziet: zonder agenda's die uit staan, zonder wat je afsloeg en zonder wat net weg is. */
export const zichtbaar = (alle: Afspraak[]) => alle.filter((a) => staatAan(a.agenda) && a.antwoord !== 'Nee' && !verborgen.get()?.(a))

export function useAfspraken() {
  useKeuze()
  useStore(verborgen)
  return zichtbaar(useStore(afspraken))
}

const vertaal = (ruw: RuweKeer[], bekend: Agenda[]) =>
  ruw.flatMap((r) => {
    const agenda = bekend.find((a) => a.id === r.agenda)
    return agenda && !r.vervallen ? [maakAfspraak(r, agenda)] : []
  })

async function leesAgendas() {
  // Bij Google is een agenda die niet ophaalt leeg. Outlook vult de zijne op een eigen manier, dus die telt altijd mee
  const nu = (await telefoon.agendas()).filter((a) => a.loopt || a.soort !== 'com.google').map(maakAgenda)
  nu.sort((a, b) => Number(b.hoofd) - Number(a.hoofd) || Number(b.schrijfbaar) - Number(a.schrijfbaar) || a.naam.localeCompare(b.naam, 'nl'))
  // Alleen de aantallen: zo is te zien of Outlook op de telefoon staat, zonder namen
  const aantallen = ['Google Agenda', 'Outlook', 'Andere agenda’s'].map((g) => `${g} ${nu.filter((a) => a.groep === g).length}`).join(', ')
  if (aantallen !== gemeld) record('agenda’s', aantallen)
  gemeld = aantallen
  agendas.set(nu)
  return nu
}
let gemeld = ''

/** Afspraken van `van` tot en met `tot`, ook buiten wat er in beeld is. */
export async function leesTussen(van: string, tot: string) {
  // Een hele dag staat in UTC, dus aan beide kanten een dag erbij en daarna precies knippen
  const [begin, eind] = [dagBegin(van), dagBegin(shift(tot, 1))]
  const ruw = await telefoon.lees(begin - 86400000, eind + 86400000)
  return vertaal(ruw, agendas.get().length ? agendas.get() : await leesAgendas()).filter((a) => a.begin < eind && (a.eind > begin || a.begin >= begin))
}

/** Een vreemd antwoord van Android komt in het logboek, zonder wat er in je agenda staat. */
export const mislukt = (wat: string) => (e: unknown) => record(wat, String((e as { code?: string })?.code ?? (e instanceof Error ? e.name : 'onbekend')))

let bezig: Promise<void> | null = null
let nogEens = false
/** Loopt er nog een tweede poging? Android geeft soms even geen antwoord, bijvoorbeeld net na het opstarten. */
let poging: ReturnType<typeof setTimeout> | null = null
const klaarMetProberen = () => {
  if (poging) clearTimeout(poging)
  poging = null
  leesfout.set(false)
}
/** Leest opnieuw wat er om de gekozen dag heen staat. Vaker aanroepen mag: het wordt er hoogstens één extra. */
export function ververs(): Promise<void> {
  nogEens = true
  return (bezig ??= (async () => {
    try {
      while (nogEens) {
        nogEens = false
        if (!telefoon.mag()) {
          if (toegang.get() !== 'nooit') toegang.set('nee')
          klaarMetProberen()
          return
        }
        await leesAgendas()
        const vandaag = isoDate(new Date())
        const d = dag.get()
        // Vandaag en morgen horen er altijd bij, ook als je verder weg kijkt. De hele maand van de gekozen dag moet erin passen
        const ver = d < shift(vandaag, -19) || d > shift(vandaag, 60)
        const om = await leesTussen(shift(ver ? d : vandaag, -50), shift(ver ? d : vandaag, 100))
        afspraken.set(ver ? [...om, ...(await leesTussen(vandaag, shift(vandaag, 1))).filter((a) => !om.some((b) => b.sleutel === a.sleutel))] : om)
        toegang.set('ja')
        gelezen.set(true)
        klaarMetProberen()
      }
    } catch (e) {
      mislukt('agenda lezen mislukt')(e)
      if (poging || leesfout.get()) {
        if (poging) clearTimeout(poging)
        poging = null
        leesfout.set(true)
      } else poging = setTimeout(() => void ververs(), 1500)
    } finally {
      bezig = null
    }
  })())
}

export function kiesDag(iso: string) {
  dag.set(iso)
  void ververs()
}

export async function vraagToegang() {
  toegang.set(await telefoon.vraag())
  if (toegang.get() === 'ja') {
    begin()
    void telefoon.haalOp().catch(mislukt('ophalen mislukt'))
  }
  await ververs()
}

let stop: (() => void) | null = null
/** Loopt mee met wat Google en Outlook op de telefoon veranderen. */
export function begin() {
  if (!stop && telefoon.mag()) {
    let straks: ReturnType<typeof setTimeout> | undefined
    stop = telefoon.volg(() => {
      // Een ophaalronde van Google geeft veel tekens achter elkaar
      clearTimeout(straks)
      straks = setTimeout(() => void ververs(), 300)
    })
  }
  return ververs()
}

/** Als de app weer voor komt: meteen lezen wat er is, en Google vragen of er meer is. */
export function kijkWeer() {
  void begin()
  if (telefoon.mag()) void telefoon.haalOp().catch(mislukt('ophalen mislukt'))
}

export async function zoek(woorden: string) {
  const vandaag = isoDate(new Date())
  const nu = Date.now()
  const gevonden = zichtbaar(vertaal(await telefoon.zoek(woorden, dagBegin(shift(vandaag, -730)), dagBegin(shift(vandaag, 730))), agendas.get()))
  const straks = gevonden.filter((a) => a.eind >= nu).sort((a, b) => a.begin - b.begin)
  const geweest = gevonden.filter((a) => a.eind < nu).sort((a, b) => b.begin - a.begin)
  // Van een reeks is de eerstvolgende keer genoeg
  const gehad = new Set<string>()
  return [...straks, ...geweest].filter((a) => !gehad.has(a.id) && gehad.add(a.id))
}

/** Een afspraak bij zijn sleutel, vers van de telefoon. */
export async function vind(sleutel: string): Promise<Afspraak | null> {
  const moment = Number(sleutel.split('@')[1])
  if (!Number.isFinite(moment)) return null
  const d = isoDate(new Date(moment))
  return (await leesTussen(shift(d, -1), shift(d, 1))).find((a) => a.sleutel === sleutel) ?? null
}
