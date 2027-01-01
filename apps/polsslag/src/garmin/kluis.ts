import * as SecureStore from 'expo-secure-store'

/** Versleutelde opslag op het toestel: de sleutel geeft toegang tot al je gezondheidsgegevens. */
export const kluis = {
  lees: (naam: string) => SecureStore.getItemAsync(`polsslag.${naam}`),
  zet: (naam: string, waarde: string) => SecureStore.setItemAsync(`polsslag.${naam}`, waarde),
  wis: (naam: string) => SecureStore.deleteItemAsync(`polsslag.${naam}`),
}
