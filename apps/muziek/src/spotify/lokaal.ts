import { requireNativeModule } from 'expo-modules-core'
import { clientId, TERUG } from './inlog'
import { NEPKLEUR } from './nep'

/** `hier` haalt het geluid naar deze telefoon. */
export type Opdracht = 'hervat' | 'pauze' | 'volgende' | 'vorige' | 'spoel' | 'hussel' | 'herhaal' | 'volume' | 'erbij' | 'hier'

interface Module {
  geinstalleerd(): boolean
  verbind(clientId: string, terug: string, vraagToegang: boolean): Promise<void>
  verbonden(): boolean
  speel(uri: string, plek: number): Promise<void>
  doe(wat: Opdracht, waarde: number, uri: string): Promise<void>
  los(): Promise<void>
  kleuren(url: string): Promise<{ kleur: string; deel: number }[]>
}
const native = requireNativeModule<Module>('SpotifyLokaal')

/** De Spotify-app op deze telefoon. Die speelt het geluid; zonder hem kan het alleen op een andere speaker. */
export const lokaal = {
  geinstalleerd: () => native.geinstalleerd(),
  /** Maakt Spotify wakker zonder het te openen. De eerste keer kan Spotify om toestemming vragen. */
  async verbind() {
    if (native.verbonden()) return
    try {
      await native.verbind(clientId, TERUG, false)
    } catch (fout) {
      if ((fout as { code?: string }).code !== 'GeenToegang') throw fout
      await native.verbind(clientId, TERUG, true)
    }
  },
  speel: (uri: string, plek: number) => native.speel(uri, plek),
  /** Bedient wat er speelt via de Spotify-app, ook op een speaker die niet naar het web luistert. */
  doe: (wat: Opdracht, waarde = 0, uri = '') => native.doe(wat, waarde, uri),
  los: () => void native.los().catch(() => {}),
}
export const hoesKleuren = async (url: string) => (NEPKLEUR[url] ? [{ kleur: NEPKLEUR[url], deel: 1 }] : native.kleuren(url))
