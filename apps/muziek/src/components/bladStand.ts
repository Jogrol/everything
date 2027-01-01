import { createStore, useStore } from '@mini/shared/lib/store'
import { dismissToast } from '@mini/shared/lib/toast'
import type { Nummer } from '../spotify/vormen'

/** Welk paneel er open is. Het nummer blijft staan terwijl het paneel dichtgaat. */
interface Stand {
  blad: 'menu' | 'erbij' | 'nieuw' | 'rij' | 'waar' | 'spotify' | null
  nummer: Nummer | null
  /** De lijst waar het nummer in aangetikt is. */
  lijstId?: string
}
const stand = createStore<Stand>({ blad: null, nummer: null })
export const useBlad = () => useStore(stand)

export function toon(blad: NonNullable<Stand['blad']>, meer: Partial<Stand> = {}) {
  dismissToast()
  stand.set((nu) => ({ ...nu, ...meer, blad }))
}
export const toonMenu = (nummer: Nummer, lijstId?: string) => toon('menu', { nummer, lijstId })
export const sluit = () => stand.set((nu) => ({ ...nu, blad: null }))
