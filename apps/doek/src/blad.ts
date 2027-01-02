import { createStore } from '@mini/shared/lib/store'
import { dismissToast } from '@mini/shared/lib/toast'
import type { CabaretKaart } from './kaarten'

export type Blad = { soort: 'meer' | 'dag'; kaart: CabaretKaart } | { soort: 'instellingen' } | null
export const blad = createStore<Blad>(null)
export const open = (b: Blad) => {
  dismissToast()
  blad.set(b)
}
export const sluit = () => blad.set(null)
