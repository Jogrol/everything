import { toast } from '@mini/shared/lib/toast'
import * as Agenda from 'expo-calendar'
import { Linking, Platform } from 'react-native'
import { dagNaam, moment, tijd, type Avond, type CabaretKaart } from './kaarten'
import { afspraken, vandaag } from './stand'

/** Zet een avond in de agenda van de telefoon. Google Agenda en onze eigen Agenda laten hem dan vanzelf zien. */
export const sleutel = (k: CabaretKaart, a: Avond) => `${k.id} ${a.start}`
/** Zo lang duurt een voorstelling ongeveer; de theaters geven geen eindtijd. */
const DUUR = 2 * 3600_000

export class GeenAgenda extends Error {}

async function mijnAgenda() {
  const { granted } = await Agenda.requestCalendarPermissions()
  if (!granted) throw new GeenAgenda('Doek mag nog niet in je agenda schrijven.')
  const open = (await Agenda.getCalendars(Agenda.EntityTypes.EVENT)).filter((c) => c.allowsModifications)
  const google = open.filter((c) => c.source?.type === 'com.google')
  const keus = google.find((c) => c.isPrimary) ?? google.find((c) => c.ownerAccount === c.source?.name) ?? google[0] ?? open.find((c) => c.isPrimary) ?? open[0]
  if (!keus) throw new GeenAgenda('Er staat geen agenda op deze telefoon waar Doek in kan schrijven.')
  return keus
}

export async function zetInAgenda(k: CabaretKaart, a: Avond) {
  const s = sleutel(k, a)
  if (afspraken.get()[s]) return
  const begin = moment(a.start)
  const nieuw = Platform.OS === 'web' ? { id: 'web' } : await (await mijnAgenda()).createEvent({ title: k.titel, startDate: begin, endDate: new Date(begin.getTime() + DUUR), location: `${k.zaal}, ${k.stad}`, notes: k.link, timeZone: 'Europe/Amsterdam' })
  afspraken.set((nu) => ({ ...nu, [s]: nieuw.id }))
}

export async function haalUitAgenda(k: CabaretKaart, a: Avond) {
  const s = sleutel(k, a)
  const id = afspraken.get()[s]
  if (!id) return
  if (Platform.OS !== 'web') {
    // In de agenda zelf al weggehaald: dan is het hier ook klaar
    const afspraak = await Agenda.ExpoCalendarEvent.get(id).catch(() => null)
    await afspraak?.delete()
  }
  afspraken.set(({ [s]: _, ...rest }) => rest)
}

const uitleg = (e: unknown) => {
  if (!(e instanceof GeenAgenda)) return toast('Je agenda nam dit niet aan. Probeer het nog eens.')
  toast(e.message, { label: 'Instellingen', run: () => void Linking.openSettings() }, 7000)
}

/** Wat de knop doet: erin of eruit, met een melding en een weg terug. */
export async function wisselAgenda(k: CabaretKaart, a: Avond) {
  const wanneer = `${dagNaam(a.start, vandaag())} om ${tijd(a.start)}`
  try {
    if (afspraken.get()[sleutel(k, a)]) {
      await haalUitAgenda(k, a)
      toast('Uit je agenda gehaald', { label: 'Zet terug', run: () => void zetInAgenda(k, a).catch(uitleg) }, 6000)
    } else {
      await zetInAgenda(k, a)
      toast(`In je agenda, ${wanneer}`, { label: 'Zet terug', run: () => void haalUitAgenda(k, a).catch(uitleg) }, 6000)
    }
  } catch (e) {
    uitleg(e)
  }
}
