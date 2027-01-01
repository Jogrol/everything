import { NEPKLEUR } from './nep'

export const lokaal = { geinstalleerd: () => true, verbind: async () => {}, speel: async (_uri: string, _plek: number) => {}, los: () => {} }
export const hoesKleuren = async (url: string) => [{ kleur: NEPKLEUR[url] ?? '#5B6266', deel: 1 }]
