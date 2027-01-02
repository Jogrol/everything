export interface Podcast {
  id: string
  naam: string
  maker: string
  over: string
  feed: string
  hoes: string
}
export interface Hoofdstuk {
  /** Seconde waarop het begint. */
  s: number
  naam: string
}
export interface Aflevering {
  id: string
  pod: string
  titel: string
  /** Verschenen, in milliseconden. */
  om: number
  /** Duur in seconden zoals de podcast hem opgeeft; 0 is onbekend. */
  duur: number
  url: string
  over: string
  hoes?: string
  /** Meegeleverde tekst. */
  tekst?: { url: string; soort: string }
  /** Hoofdstukken, in de feed zelf of op een eigen adres. */
  hfd?: Hoofdstuk[] | string
}
export interface Regel {
  s: number
  wie: string
  z: string
}
export interface Kort {
  zin: string
  punten: { s: number; z: string }[]
}

/** 1:05 of 1:02:05 */
export function klok(sec: number) {
  const s = Math.max(0, Math.floor(sec))
  const u = Math.floor(s / 3600)
  const m = Math.floor(s / 60) % 60
  return `${u ? `${u}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`
}
export function minuten(sec: number) {
  const m = Math.max(1, Math.round(sec / 60))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} uur${m % 60 ? ` ${m % 60}` : ''}`
}
/** Hoe laat het is over zoveel seconden. */
export const over = (sec: number, nu = Date.now()) => new Date(nu + sec * 1000).toLocaleTimeString('nl-NL', { hour: 'numeric', minute: '2-digit' })

const DAG = 86_400_000
const nacht = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
export function dag(ms: number, nu = Date.now()) {
  const n = Math.round((nacht(nu) - nacht(ms)) / DAG)
  if (n <= 0) return 'vandaag'
  if (n === 1) return 'gisteren'
  const d = new Date(ms)
  if (n < 7) return d.toLocaleDateString('nl-NL', { weekday: 'long' })
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date(nu).getFullYear() ? {} : { year: 'numeric' }) })
}
export const keer = (sn: number) => String(sn).replace('.', ',')

/** Korte vaste naam voor een lange sleutel. */
export function kortNaam(tekst: string) {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < tekst.length; i++) {
    const c = tekst.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}

/** Wat er bij "Nieuw" hoort: verschenen rond of na het volgen, en altijd de laatste. Begonnen afleveringen blijven staan. */
export function isNieuw(a: Aflevering, i: number, sinds: number, begonnen: boolean, nu = Date.now()) {
  return begonnen || i === 0 || (a.om > sinds - 7 * DAG && a.om > nu - 21 * DAG)
}
