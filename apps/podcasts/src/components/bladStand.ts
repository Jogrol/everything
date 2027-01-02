import { createStore, useStore } from '@mini/shared/lib/store'
import { dismissToast } from '@mini/shared/lib/toast'

/** Welk paneel er open is. De aflevering blijft staan terwijl het paneel dichtgaat. */
interface Stand {
  blad: 'zoek' | 'aflevering' | 'kort' | 'hoofdstukken' | 'toon' | 'waar' | 'rij' | null
  id: string | null
  /** Waar het zoekpaneel mee opent. */
  vraag: string
  /** Welke samenvatting er staat. */
  deel: 'tot' | 'alles'
}
const stand = createStore<Stand>({ blad: null, id: null, vraag: '', deel: 'tot' })
export const useBlad = () => useStore(stand)
export const blad = () => stand.get()

export function toon(blad: NonNullable<Stand['blad']>, meer: Partial<Omit<Stand, 'blad'>> = {}) {
  dismissToast()
  stand.set((n) => ({ ...n, ...meer, blad }))
}
export const zetDeel = (deel: Stand['deel']) => stand.set((n) => ({ ...n, deel }))
export const sluit = () => stand.set((n) => ({ ...n, blad: null }))

/** Waarop "Lees mee" opent, ook als Claude zoekt. */
export const zoekwoord = createStore('')
