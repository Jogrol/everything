import 'expo-sqlite/localStorage/install'
import { createStore } from '@mini/shared/lib/store'
import type { Vanaf } from './geluid'

export type Horen = 'altijd' | 'bij' | 'uit'
export type Camera = 'uit' | 'voor' | 'achter'
export interface Keuzes {
  horen: Horen
  vanaf: Vanaf
  camera: Camera
  kamer: string
}
const PLEK = 'babyfoon:keuzes'
const GEHEIM = 'babyfoon:geheim'
const begin: Keuzes = { horen: 'bij', vanaf: 'normaal', camera: 'voor', kamer: 'Kinderkamer' }

function lees(): Keuzes {
  try {
    return { ...begin, ...JSON.parse(localStorage.getItem(PLEK) ?? '{}') }
  } catch {
    return begin
  }
}
export const keuzes = createStore<Keuzes>(lees())
export function kies(deel: Partial<Keuzes>) {
  keuzes.set((nu) => ({ ...nu, ...deel }))
  localStorage.setItem(PLEK, JSON.stringify(keuzes.get()))
}

/** Het geheim van dit paar telefoons; leeg zolang er nog niet gekoppeld is. */
export const geheim = createStore(localStorage.getItem(GEHEIM) ?? '')
export function bewaarGeheim(nieuw: string) {
  geheim.set(nieuw)
  localStorage.setItem(GEHEIM, nieuw)
}
