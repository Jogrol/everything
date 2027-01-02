import { requireNativeModule } from 'expo'
import { PermissionsAndroid } from 'react-native'
import type { Telefoon } from './vormen'

type Native = Omit<Telefoon, 'vraag' | 'volg'> & {
  volg(aan: boolean): void
  addListener(naam: 'onWijziging', doe: () => void): { remove(): void }
}

/** De agenda-opslag van Android, via `modules/telefoonagenda`. In een browser vervangt `telefoon.web.ts` dit. */
const native = requireNativeModule<Native>('TelefoonAgenda')

export const telefoon: Telefoon = {
  mag: () => native.mag(),
  async vraag() {
    const { READ_CALENDAR, WRITE_CALENDAR } = PermissionsAndroid.PERMISSIONS
    const uitkomst = Object.values(await PermissionsAndroid.requestMultiple([READ_CALENDAR, WRITE_CALENDAR]))
    if (native.mag()) return 'ja'
    return uitkomst.includes(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) ? 'nooit' : 'nee'
  },
  volg(doe) {
    const luister = native.addListener('onWijziging', doe)
    native.volg(true)
    return () => {
      luister.remove()
      native.volg(false)
    }
  },
  haalOp: () => native.haalOp(),
  agendas: () => native.agendas(),
  lees: (van, tot) => native.lees(van, tot),
  zoek: (woorden, van, tot) => native.zoek(woorden, van, tot),
  bron: (id) => native.bron(id),
  maak: (velden, meldingen) => native.maak(velden, meldingen),
  wijzig: (id, velden) => native.wijzig(id, velden),
  maakLos: (id, moment, velden) => native.maakLos(id, moment, velden),
  herinner: (id, minuten) => native.herinner(id, minuten),
  haalWeg: (id) => native.haalWeg(id),
  antwoord: (id, antwoord) => native.antwoord(id, antwoord),
}
