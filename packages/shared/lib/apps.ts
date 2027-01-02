import { openApplication } from 'expo-intent-launcher'
import { Platform } from 'react-native'
import type { IconName } from '../ui/icons'
import { color } from '../ui/theme'
import { toast } from './toast'

export const apps = {
  boodschappen: { name: 'Boodschappen', package: 'nl.jogrol.boodschappen' },
  financien: { name: 'Financiën', package: 'nl.jogrol.financien' },
  polsslag: { name: 'Polsslag', package: 'nl.jogrol.polsslag' },
  taken: { name: 'Taken', package: 'nl.jogrol.taken' },
  recepten: { name: 'Recepten', package: 'nl.jogrol.recepten' },
  doek: { name: 'Doek', package: 'nl.jogrol.doek' },
  muziek: { name: 'Muziek', package: 'nl.jogrol.muziek' },
  podcasts: { name: 'Podcasts', package: 'nl.jogrol.podcasts' },
  agenda: { name: 'Agenda', package: 'nl.jogrol.agenda' },
  landjepik: { name: 'Landjepik', package: 'nl.jogrol.landjepik' },
}

/** Apps met gegevens uit Thuis: die delen één login. */
export const loginApps: { name: string; icon: IconName; fill: string; mark: string }[] = [
  { name: 'Recepten', icon: 'pan', fill: color.recepten, mark: color.white },
  { name: 'Boodschappen', icon: 'lijst', fill: color.boodschappen, mark: color.ink },
  { name: 'Taken', icon: 'taak', fill: color.taken, mark: color.white },
  { name: 'Financiën', icon: 'euro', fill: color.financien, mark: color.white },
]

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
