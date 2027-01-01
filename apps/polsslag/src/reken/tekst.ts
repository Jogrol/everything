import { beginVan, dagNaam, datumTekst, isoVan, plus, vandaag } from '../garmin/datum'
import type { Sport } from '../garmin/vormen'

/** "13.130" en "8,2": zelf gedaan, want niet elke telefoon kent de Nederlandse schrijfwijze. */
export function nl(x: number, cijfers = 0) {
  const [heel, deel] = Math.abs(x).toFixed(cijfers).split('.')
  const min = x < 0 && +Math.abs(x).toFixed(cijfers) !== 0 ? '-' : ''
  return min + heel!.replace(/\B(?=(\d{3})+$)/g, '.') + (deel ? `,${deel}` : '')
}
const twee = (n: number) => String(n).padStart(2, '0')
export const klok = (ms: number) => {
  const d = new Date(ms)
  return `${d.getHours()}:${twee(d.getMinutes())}`
}
export const klokMin = (m: number) => `${Math.floor(m / 60) % 24}:${twee(Math.floor(m % 60))}`
/** Seconden als 5:27 of 1:04:09. */
export function tijd(sec: number) {
  const s = Math.round(sec)
  const u = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${u ? `${u}:${twee(m)}` : m}:${twee(s % 60)}`
}
/** Minuten als 7:45. */
export const uurMin = (min: number) => `${Math.floor(Math.round(min) / 60)}:${twee(Math.round(min) % 60)}`
export const duurTekst = (sec: number) => {
  const m = Math.round(sec / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} u ${twee(m % 60)}`
}

const NAMEN: [RegExp, string][] = [
  [/run|track/, 'Hardlopen'],
  [/cycl|bik|bmx/, 'Fietsen'],
  [/swim/, 'Zwemmen'],
  [/hik/, 'Wandeltocht'],
  [/walk/, 'Wandelen'],
  [/strength/, 'Kracht'],
  [/yoga/, 'Yoga'],
  [/pilates/, 'Pilates'],
  [/row/, 'Roeien'],
  [/cardio|hiit|fitness/, 'Cardio'],
  [/ski|snowboard/, 'Wintersport'],
  [/skat/, 'Schaatsen'],
]
export const soortNaam = (soort: string) => NAMEN.find(([r]) => r.test(soort))?.[1] ?? 'Activiteit'
export const sportNaam = (s: Sport) => s.naam || soortNaam(s.soort)

/** Lopen gaat in minuten per kilometer, zwemmen per 100 meter, en op wielen telt de snelheid. */
export type Tempo = { eenheid: string; naam: string; toon: (meterPerSec: number) => string; omgekeerd: boolean }
export function tempoVan(soort: string): Tempo {
  if (/swim/.test(soort)) return { naam: 'Tempo', eenheid: 'per 100 m', toon: (v) => tijd(100 / v), omgekeerd: true }
  if (/run|walk|hik|track/.test(soort)) return { naam: 'Tempo', eenheid: 'per km', toon: (v) => tijd(1000 / v), omgekeerd: true }
  return { naam: 'Snelheid', eenheid: 'km/u', toon: (v) => nl(v * 3.6, 1), omgekeerd: false }
}
/** Het getal dat een activiteit samenvat: afstand, of anders de tijd. */
export const maatVan = (s: Sport) => (s.afstand ? { g: nl(s.afstand / 1000, 1), e: 'km' } : { g: String(Math.round(s.duur / 60)), e: 'min' })
export const tempoTekst = (s: Sport) => {
  if (!s.afstand || !s.snelheid) return s.hart ? `${Math.round(s.hart)} gemiddeld` : ''
  const t = tempoVan(s.soort)
  return `${t.toon(s.snelheid)} ${t.eenheid}`
}

const hoofd = (s: string) => s[0]!.toUpperCase() + s.slice(1)
/** "Vandaag", "Dinsdag" of "12 maart". */
export function dagTekst(iso: string, nu = vandaag()) {
  if (iso === nu) return 'Vandaag'
  if (iso === plus(nu, -1)) return 'Gisteren'
  return iso > plus(nu, -7) && iso < nu ? hoofd(dagNaam(iso)) : datumTekst(iso, nu)
}
/** Wanneer Garmin voor het laatst iets hoorde: alleen de tijd, of de dag als het langer geleden is. */
export function syncTekst(ms: number | null) {
  if (!ms) return '–'
  const d = isoVan(ms)
  return d === vandaag() ? klok(ms) : d === plus(vandaag(), -1) ? 'gisteren' : `${beginVan(d).getDate()} ${datumTekst(d).split(' ')[1]!.slice(0, 3)}`
}
