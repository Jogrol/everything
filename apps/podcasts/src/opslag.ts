import 'expo-sqlite/localStorage/install'
import { createStore, type Store } from '@mini/shared/lib/store'
import type { Aflevering, Kort, Podcast } from './model'

/** Alles wat Podcasts onthoudt. Het staat alleen op deze telefoon. */
export function lees<T>(naam: string, begin: T): T {
  try {
    return (JSON.parse(localStorage.getItem(`podcasts:${naam}`) ?? 'null') as T | null) ?? begin
  } catch {
    // Onleesbaar: dan beginnen we opnieuw
    return begin
  }
}
export function schrijf(naam: string, waarde: unknown) {
  if (waarde === null || waarde === undefined) localStorage.removeItem(`podcasts:${naam}`)
  else localStorage.setItem(`podcasts:${naam}`, JSON.stringify(waarde))
}
function bewaard<T>(naam: string, begin: T): Store<T> {
  const store = createStore(lees(naam, begin))
  store.subscribe(() => schrijf(naam, store.get()))
  return store
}

export interface Gevolgd extends Podcast {
  sinds: number
  /** Nieuwe afleveringen alvast ophalen. */
  auto: boolean
  merk?: string
}
export interface Geluisterd {
  /** Seconde waar je was. */
  p: number
  /** Echte duur, zodra de speler hem weet. */
  d?: number
  /** Helemaal gehoord, of zo gezet. */
  klaar?: boolean
  om: number
}
export interface Zin {
  /** Aflevering en seconde samen. */
  id: string
  a: string
  s: number
  wie: string
  z: string
}
/** Een aflevering met de podcast erbij, zodat hij ook zonder volgen te spelen is. */
export interface Los {
  a: Aflevering
  p: Podcast
}

/** In de volgorde waarin je ze ging volgen. */
export const volg = bewaard<Record<string, Gevolgd>>('volg', {})
export const luister = bewaard<Record<string, Geluisterd>>('luister', {})
export const los = bewaard<Record<string, Los>>('los', {})
export const nu = bewaard<string | null>('nu', null)
export const rij = bewaard<string[]>('rij', [])
export const toonstand = bewaard<{ snelheid: number; stiltes: boolean }>('toon', { snelheid: 1, stiltes: false })
export const zinnen = bewaard<Zin[]>('zinnen', [])
/** Per podcast de kleur van de hoes. */
export const kleuren = bewaard<Record<string, string>>('kleuren', {})
export const korten = bewaard<Record<string, { alles?: Kort; tot?: Kort & { s: number } }>>('kort', {})
/** Opgehaalde geluidsbestanden. */
export const opgehaald = bewaard<Record<string, { pad: string; mb: number }>>('opgehaald', {})
/** Zoveel seconden loopt het geluid achter op de tekst, door reclame vooraf. */
export const verschil = bewaard<Record<string, number>>('verschil', {})
/** Teksten die nu gemaakt worden: het nummer van de opdracht op de server. */
export const maakt = bewaard<Record<string, string>>('maakt', {})
export const sonos = bewaard<{ adres: string | null; op: string | null; naam: string }>('sonos', { adres: null, op: null, naam: '' })
export const ververst = bewaard('ververst', 0)
