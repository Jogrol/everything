import { toast, toastUndo } from '@mini/shared/lib/toast'
import { createStore } from '@mini/shared/lib/store'
import { openApplication, startActivityAsync } from 'expo-intent-launcher'
import { Linking, Platform } from 'react-native'
import { blanco, conceptVan, isAnders, Kan, kerenVoor, verwijder, volgendUur, voegToe, wijzig, type Concept, type Gedaan, type Keren } from './agenda/bewerk'
import { dagVan, type Afspraak } from './agenda/dag'
import { dag, kiesDag, mislukt } from './agenda/stand'
import { telefoon } from './agenda/telefoon'
import type { Bron } from './agenda/vormen'

/** Welk paneel er open staat. Knoppen, het snelmenu en Claude openen ze allemaal hier. */
export type Blad =
  | { soort: 'open'; afspraak: Afspraak; bron: Bron | null }
  | { soort: 'vorm'; concept: Concept; van?: { afspraak: Afspraak; bron: Bron } }
  | { soort: 'keren'; afspraak: Afspraak; keren: Keren[]; wat: 'wijzig' | 'weg'; doe: (k: Keren) => Promise<Gedaan> }
  | { soort: 'zoek'; woorden: string }
  | { soort: 'bronnen' }

export const blad = createStore<Blad | null>(null)
export const sluit = () => blad.set(null)
/** De hele maand in plaats van de week. */
export const maand = createStore(false)
/** In de lijst alleen de gekozen dag, in plaats van de hele week of maand. */
export const eenDag = createStore(false)
export function kiesEenDag(iso: string) {
  eenDag.set(true)
  kiesDag(iso)
}
/** De hele week of maand waar deze dag in valt. */
export function kiesAlles(iso: string) {
  eenDag.set(false)
  kiesDag(iso)
}

/** Voert iets uit en vertelt wat er gebeurde, met een weg terug. */
export async function meld(doe: Promise<Gedaan>) {
  try {
    const { tekst, terug } = await doe
    if (terug) toastUndo(tekst, () => void terug())
    else toast(tekst)
  } catch (e) {
    if (!(e instanceof Kan)) mislukt('bewaren mislukt')(e)
    toast(e instanceof Kan ? e.message : 'Dat lukte niet. Probeer het nog eens.')
  }
}

export async function open(afspraak: Afspraak) {
  blad.set({ soort: 'open', afspraak, bron: await telefoon.bron(afspraak.id).catch(() => null) })
}

export function nieuw(op = dag.get(), begin = volgendUur(op)) {
  blad.set({ soort: 'vorm', concept: blanco(op, begin) })
}

export async function bewerk(afspraak: Afspraak) {
  const bron = await telefoon.bron(afspraak.id).catch(() => null)
  if (!bron) return toast('Deze afspraak bestaat niet meer.')
  blad.set({ soort: 'vorm', concept: conceptVan(afspraak, bron), van: { afspraak, bron } })
}

/** Bewaart wat in het formulier staat, en vraagt bij een reeks eerst om welke keren het gaat. */
export function bewaar(concept: Concept, van?: { afspraak: Afspraak; bron: Bron }) {
  const naar = () => dag.get() !== concept.dag && kiesDag(concept.dag)
  if (!van) {
    sluit()
    naar()
    return void meld(voegToe(concept))
  }
  const { afspraak, bron } = van
  if (!isAnders(concept, conceptVan(afspraak, bron))) return sluit()
  const doe = (k: Keren) => {
    naar()
    return wijzig(afspraak, concept, k)
  }
  kiesKeren(afspraak, kerenVoor(afspraak, bron, concept), 'wijzig', doe)
}

export async function vraagWeg(afspraak: Afspraak) {
  const bron = await telefoon.bron(afspraak.id).catch(() => null)
  kiesKeren(afspraak, bron ? kerenVoor(afspraak, bron) : ['deze'], 'weg', (k) => verwijder(afspraak, k))
}

function kiesKeren(afspraak: Afspraak, keren: Keren[], wat: 'wijzig' | 'weg', doe: (k: Keren) => Promise<Gedaan>) {
  if (keren.length > 1) return blad.set({ soort: 'keren', afspraak, keren, wat, doe })
  sluit()
  void meld(doe(keren[0]!))
}

/** Naar het videogesprek, of de route naar de plek in de kaarten-app. */
export function gaNaar(a: Afspraak) {
  const adres = a.gesprek ?? (/^https?:\/\//.test(a.plek) ? a.plek : Platform.OS === 'android' ? `geo:0,0?q=${encodeURIComponent(a.plek)}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.plek)}`)
  Linking.openURL(adres).catch(() => toast('Er is geen app die dit kan openen.'))
}

export const GOOGLE = 'com.google.android.calendar'
export const OUTLOOK = 'com.microsoft.office.outlook'
export function openApp(pakket: string, naam: string) {
  try {
    if (Platform.OS !== 'android') throw new Error('alleen op Android')
    openApplication(pakket)
  } catch {
    toast(`${naam} staat niet op dit toestel.`)
  }
}

/** Voor wat je hier niet kunt wijzigen. */
export function openBijBron(a: Afspraak) {
  if (a.agenda.groep === 'Outlook') return openApp(OUTLOOK, 'Outlook')
  if (Platform.OS !== 'android') return openApp(GOOGLE, 'Google Agenda')
  startActivityAsync('android.intent.action.VIEW', { data: `content://com.android.calendar/events/${a.id}`, packageName: a.agenda.groep === 'Google Agenda' ? GOOGLE : undefined, extra: { beginTime: a.begin, endTime: a.eind } }).catch(() => openApp(GOOGLE, 'Google Agenda'))
}

export const toonDag = (a: Afspraak) => dag.get() !== dagVan(a) && kiesDag(dagVan(a))
