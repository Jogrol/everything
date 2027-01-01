import 'expo-sqlite/localStorage/install'
import { createStore, useStore } from '@mini/shared/lib/store'
import type { Soort } from './bron'
import { beginVan, plus } from './datum'
import type { Dagen, Lijn, Spoor, Sport } from './vormen'

/** Alles staat op de telefoon en gaat nergens anders heen. Dagen per jaar bij elkaar, zodat opslaan vlot blijft. */
const V = 'polsslag:'
export interface Stand {
  klaar: boolean
  gekoppeld: boolean
  bezig: boolean
  /** Wanneer Polsslag bij Garmin keek, en wanneer het horloge daar voor het laatst was. */
  laatst: number | null
  horloge: number | null
  fout: Soort | null
  /** Welk jaar nu binnenkomt en hoe ver dat is, van 0 tot 1. */
  oud: { jaar: number; deel: number; klaar: boolean } | null
}
const LEEG: Stand = { klaar: false, gekoppeld: false, bezig: false, laatst: null, horloge: null, fout: null, oud: null }

export const stand = createStore<Stand>(LEEG)
export const dagen = createStore<Dagen>({})
export const sporten = createStore<Sport[]>([])
/** Per dag de hartslag door de dag heen, per activiteit het spoor. `null` is: geprobeerd, er is niets. */
export const lijnen = createStore<Record<string, (Lijn & { om: number }) | null>>({})
export const sporen = createStore<Record<number, Spoor | null>>({})
export const useStand = () => useStore(stand)
export const useDagen = () => useStore(dagen)
export const useSporten = () => useStore(sporten)

const lees = <T,>(sleutel: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(V + sleutel) ?? 'null') as T | null
  } catch {
    return null
  }
}
const schrijf = (sleutel: string, x: unknown) => localStorage.setItem(V + sleutel, JSON.stringify(x))

/** Wat over een herstart heen blijft. */
export function zetStand(x: Partial<Stand>) {
  stand.set((s) => ({ ...s, ...x }))
  const { laatst, horloge, oud, fout } = stand.get()
  if ('laatst' in x || 'horloge' in x || 'oud' in x || 'fout' in x) schrijf('stand', { laatst, horloge, oud, fout })
}

export function laad() {
  const alle: Dagen = {}
  for (const jaar of lees<string[]>('jaren') ?? []) Object.assign(alle, lees<Dagen>(`dagen:${jaar}`))
  dagen.set(alle)
  sporten.set(lees<Sport[]>('sporten') ?? [])
  stand.set((s) => ({ ...s, ...lees<Partial<Stand>>('stand') }))
}

export function voegDagen(nieuw: Dagen) {
  const datums = Object.keys(nieuw)
  if (!datums.length) return
  const alle = { ...dagen.get() }
  for (const d of datums) alle[d] = { ...alle[d], ...nieuw[d] }
  dagen.set(alle)
  const jaren = new Set(datums.map((d) => d.slice(0, 4)))
  for (const jaar of jaren) schrijf(`dagen:${jaar}`, Object.fromEntries(Object.entries(alle).filter(([d]) => d.startsWith(jaar))))
  schrijf('jaren', [...new Set([...(lees<string[]>('jaren') ?? []), ...jaren])])
}

/** `vanaf` en `tot`: in die periode verdwijnt wat Garmin niet meer heeft, zodat een verwijderde activiteit ook hier weggaat. */
export function voegSporten(nieuw: Sport[], vanaf?: string) {
  const ids = new Set(nieuw.map((s) => s.id))
  const grens = vanaf ? beginVan(vanaf).getTime() : Infinity
  const blijft = sporten.get().filter((s) => !ids.has(s.id) && s.start < grens)
  sporten.set([...nieuw, ...blijft].sort((a, b) => b.start - a.start))
  schrijf('sporten', sporten.get())
}

export function zetLijn(dag: string, lijn: Lijn) {
  const x = { ...lijn, om: Date.now() }
  lijnen.set((l) => ({ ...l, [dag]: x }))
  schrijf(`lijn:${dag}`, x)
}
export function leesLijn(dag: string) {
  const er = lijnen.get()[dag]
  if (er !== undefined) return er
  const x = lees<Lijn & { om: number }>(`lijn:${dag}`)
  if (x) lijnen.set((l) => ({ ...l, [dag]: x }))
  return x
}
/** Pas af als hij is opgehaald nadat de dag om was, met de ochtend erna voor het horloge. */
export const isAf = (dag: string, om: number) => om > beginVan(plus(dag, 1)).getTime() + 12 * 3600_000

export function zetSpoor(id: number, spoor: Spoor | null, bewaar = true) {
  sporen.set((s) => ({ ...s, [id]: spoor }))
  if (bewaar) schrijf(`spoor:${id}`, spoor ?? 'geen')
}
export function leesSpoor(id: number): Spoor | null | undefined {
  const er = sporen.get()[id]
  if (er !== undefined) return er
  const x = lees<Spoor | 'geen'>(`spoor:${id}`)
  if (!x) return undefined
  const spoor = x === 'geen' ? null : x
  sporen.set((s) => ({ ...s, [id]: spoor }))
  return spoor
}

export function wisAlles() {
  const weg: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(V)) weg.push(k)
  }
  weg.forEach((k) => localStorage.removeItem(k))
  dagen.set({})
  sporten.set([])
  lijnen.set({})
  sporen.set({})
  stand.set({ ...LEEG, klaar: true })
}
