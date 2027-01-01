import type { Opdracht } from './lokaal'
import { NEPKLEUR, nepHier, nepSpeel } from './nep'

export const lokaal = { geinstalleerd: () => true, verbind: async () => {}, speel: nepSpeel, doe: async (wat: Opdracht, waarde = 0, uri = '') => nepHier(wat, waarde, uri), los: () => {} }
export const hoesKleuren = async (url: string) => [{ kleur: NEPKLEUR[url] ?? '#5B6266', deel: 1 }]
