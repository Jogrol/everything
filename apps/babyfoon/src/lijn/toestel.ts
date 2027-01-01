import { requireNativeModule } from 'expo-modules-core'
import { PermissionsAndroid, Platform } from 'react-native'
import type { Rol } from './geheim'
import { tik } from './klok'

interface Module {
  start(rol: Rol, titel: string, tekst: string, camera: boolean): void
  werkBij(titel: string, tekst: string): void
  stop(): void
  levend(): void
  alarm(aan: boolean, titel: string, tekst: string): void
  melding(titel: string | null, tekst: string): void
  lamp(aan: boolean): void
  licht(): number
  volume(minstens: number): number
  accuVrij(): void
  addListener(naam: 'onTik' | 'onActie', doe: (e: { actie: string }) => void): { remove(): void }
}

/**
 * De Android-dienst in `modules/toestel`: houdt de app wakker met het scherm uit, tikt de klok,
 * toont de meldingen en laat het alarm klinken, ook als de app zelf vastloopt.
 */
const native = requireNativeModule<Module>('Toestel')
native.addListener('onTik', () => tik())

export const toestel = {
  start: native.start.bind(native),
  werkBij: native.werkBij.bind(native),
  stop: native.stop.bind(native),
  levend: native.levend.bind(native),
  alarm: native.alarm.bind(native),
  melding: native.melding.bind(native),
  lamp: native.lamp.bind(native),
  licht: () => {
    const lux = native.licht()
    return lux < 0 ? null : lux
  },
  volume: native.volume.bind(native),
  accuVrij: native.accuVrij.bind(native),
  opActie: (doe: (actie: string) => void) => {
    const sub = native.addListener('onActie', (e) => doe(e.actie))
    return () => sub.remove()
  },
}

/** Vraagt om microfoon, meldingen en (als het mag) de camera. Zonder microfoon kan de babytelefoon niets. */
export async function vraagToegang(rol: Rol, camera: boolean) {
  if (Platform.OS !== 'android') return { microfoon: true, camera }
  const P = PermissionsAndroid.PERMISSIONS
  const lijst = [...(rol === 'baby' ? [P.RECORD_AUDIO!, ...(camera ? [P.CAMERA!] : [])] : []), ...(Number(Platform.Version) >= 33 ? [P.POST_NOTIFICATIONS!] : [])]
  const uit = lijst.length ? await PermissionsAndroid.requestMultiple(lijst) : ({} as Record<string, string>)
  const mag = (naam?: string) => !!naam && (uit as Record<string, string>)[naam] === PermissionsAndroid.RESULTS.GRANTED
  return { microfoon: rol === 'ouder' || mag(P.RECORD_AUDIO), camera: camera && mag(P.CAMERA) }
}
