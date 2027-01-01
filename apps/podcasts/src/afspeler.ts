import { requireNativeModule } from 'expo'
import type { Afspeler, SpelerStand } from './klank'

type Kaal = Omit<Afspeler, 'zet' | 'rij' | 'luister'> & { zet(json: string, plek: number, speel: boolean): Promise<void>; rij(json: string): Promise<void>; addListener(wat: 'stand', oor: (s: SpelerStand) => void): { remove(): void } }
const kaal = requireNativeModule<Kaal>('Afspeler')

export const afspeler: Afspeler = {
  laatste: () => kaal.laatste(),
  stand: () => kaal.stand(),
  zet: (items, plek, speel) => kaal.zet(JSON.stringify(items), plek, speel),
  rij: (items) => kaal.rij(JSON.stringify(items)),
  speel: () => kaal.speel(),
  pauze: () => kaal.pauze(),
  ga: (plek) => kaal.ga(plek),
  leeg: () => kaal.leeg(),
  toon: (snelheid, stiltes) => kaal.toon(snelheid, stiltes),
  slaap: (na) => kaal.slaap(na),
  kleuren: (url) => kaal.kleuren(url),
  open: (adressen, poort) => kaal.open(adressen, poort),
  luister(oor) {
    const s = kaal.addListener('stand', oor)
    return () => s.remove()
  },
}
