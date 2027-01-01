import * as SecureStore from 'expo-secure-store'

/** Versleutelde opslag op het toestel: de vernieuwsleutel is zoveel waard als een wachtwoord. */
export const kluis = {
  lees: (naam: string) => SecureStore.getItemAsync(`muziek.${naam}`),
  zet: (naam: string, waarde: string) => SecureStore.setItemAsync(`muziek.${naam}`, waarde),
  wis: (naam: string) => SecureStore.deleteItemAsync(`muziek.${naam}`),
}
