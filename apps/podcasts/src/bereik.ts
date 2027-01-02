import { createStore } from '@mini/shared/lib/store'
import * as Network from 'expo-network'

/** Is er internet? Zonder is alleen te horen wat is opgehaald. */
export const isOnline = createStore(true)
const neem = (s: { isConnected?: boolean }) => isOnline.set(s.isConnected !== false)
export function volgBereik() {
  Network.getNetworkStateAsync().then(neem, () => {})
  const s = Network.addNetworkStateListener(neem)
  return () => s.remove()
}
