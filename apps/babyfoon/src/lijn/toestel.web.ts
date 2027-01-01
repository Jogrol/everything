import type { Rol } from './geheim'

/** In de browser, om te testen: geen dienst en geen echt alarm, wel een spoor van wat er zou gebeuren. */
const spoor: string[] = ((globalThis as { __toestel?: string[] }).__toestel = [])
const doe =
  (naam: string) =>
  (...a: unknown[]) =>
    void spoor.push([naam, ...a].join(' '))
let lux: number | null = null
;(globalThis as { __lux?: (v: number) => void }).__lux = (v) => (lux = v)

export const toestel = {
  start: doe('start') as (rol: Rol, titel: string, tekst: string, camera: boolean) => void,
  werkBij: doe('werkBij') as (titel: string, tekst: string) => void,
  stop: doe('stop') as () => void,
  levend: () => {},
  alarm: doe('alarm') as (aan: boolean, titel: string, tekst: string) => void,
  melding: doe('melding') as (titel: string | null, tekst: string) => void,
  lamp: doe('lamp') as (aan: boolean) => void,
  licht: () => lux,
  volume: (_: number) => 1,
  accuVrij: () => {},
  opActie: (_: (actie: string) => void) => () => {},
}
export const vraagToegang = async (_: Rol, camera: boolean) => ({ microfoon: true, camera })
