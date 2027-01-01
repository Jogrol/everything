import { openApplication } from 'expo-intent-launcher'
import { Platform } from 'react-native'
import { toast } from './toast'

export const apps = {
  boodschappen: { name: 'Boodschappen', package: 'nl.jogrol.boodschappen' },
  financien: { name: 'Financiën', package: 'nl.jogrol.financien' },
  polsslag: { name: 'Polsslag', package: 'nl.jogrol.polsslag' },
  taken: { name: 'Taken', package: 'nl.jogrol.taken' },
  recepten: { name: 'Recepten', package: 'nl.jogrol.recepten' },
}

/** Haalt de andere app naar voren, precies zoals je hem achterliet. */
export function openApp(id: keyof typeof apps) {
  const app = apps[id]
  try {
    if (Platform.OS !== 'android') throw new Error('alleen op Android')
    openApplication(app.package)
  } catch {
    toast(`${app.name} staat nog niet op dit toestel.`)
  }
}
