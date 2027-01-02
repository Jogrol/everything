import { createStore } from '@mini/shared/lib/store'
import type { AvondKaart, Periode } from './kaarten'

export const STEDEN = ['Den Bosch', 'Amsterdam', 'Utrecht'] as const
export type Stad = (typeof STEDEN)[number]
/** Wat je op In de buurt koos. */
export const buurt = createStore<{ stad: Stad; periode: Periode; zaal: string | null; soort: AvondKaart['soort'] | 'alles' }>({ stad: 'Den Bosch', periode: 'maand', zaal: null, soort: 'alles' })
export const zetBuurt = (wat: Partial<ReturnType<typeof buurt.get>>) => buurt.set((nu) => ({ ...nu, ...wat }))
