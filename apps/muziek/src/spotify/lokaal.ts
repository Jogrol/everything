import { requireNativeModule } from 'expo-modules-core'
import { clientId, TERUG } from './inlog'
import { NEPKLEUR } from './nep'

interface Module {
  geinstalleerd(): boolean
  verbind(clientId: string, terug: string, vraagToegang: boolean): Promise<void>
  verbonden(): boolean
  speel(uri: string, plek: number): Promise<void>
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
  los: () => void native.los().catch(() => {}),
}
export const hoesKleuren = async (url: string) => (NEPKLEUR[url] ? [{ kleur: NEPKLEUR[url], deel: 1 }] : native.kleuren(url))
