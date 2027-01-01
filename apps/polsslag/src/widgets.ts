import { drawing, widget } from '@mini/shared/lib/widget'
import { color } from '@mini/shared/ui/theme'
import { vandaag } from './garmin/datum'
import { leesLijn, lijnen, stand } from './garmin/opslag'
import { delen, pad, pas } from './reken/teken'
import { klokMin } from './reken/tekst'

const strip = widget('PolsslagDag', 'beeld', {
  naam: 'Polsslag',
  open: 'polsslag:///',
  kleur: color.polsslag,
  inkt: color.white,
  icon: require('../assets/icon.png') as number,
  eigen: true,
  laag: true,
})
const WIDE = 322
const LINE = 212

/** Je hartslag van vandaag als lijn, met de laatste meting en de tijd daarvan. Nooit live. */
export async function tekenWidget() {
  if (!stand.get().gekoppeld) return strip.show({ leeg: 'Koppel je horloge' })
  const punten = leesLijn(vandaag())?.hart ?? []
  const nu = punten.at(-1)
  if (!nu) return strip.show({ leeg: 'Nog geen hartslag vandaag' })
  const w = punten.map((p) => p[1])
  const laag = Math.min(40, ...w)
  const hoog = Math.max(110, ...w)
  const begin = punten[0]![0]
  const lang = Math.max(60, nu[0] - begin)
  const xy = ([m, v]: readonly [number, number]): [number, number] => [2 + ((m - begin) / lang) * (LINE - 10), 58 - ((v - laag) / (hoog - laag)) * 52]
  const [x, y] = xy(nu)
  const beeld = await drawing('dag', WIDE, 64, [
    ...delen(punten).map((stuk) => ({ pad: pad(stuk.map(xy)), lijn: 2, kleur: color.polsslag })),
    { pad: `M${x - 5},${y}a5,5 0 1,0 10,0a5,5 0 1,0 -10,0z`, kleur: color.polsslag },
    { tekst: String(nu[1]), x: WIDE, y: 40, maat: 42, rechts: true },
    { tekst: `om ${klokMin(nu[0])}`, x: WIDE, y: 58, maat: 13, kleur: color.soft, rechts: true },
  ])
  await strip.show({ beeld, uitleg: `Hartslag ${nu[1]} om ${klokMin(nu[0])}` })
}

let wacht: ReturnType<typeof setTimeout> | undefined
const straks = () => {
  clearTimeout(wacht)
  wacht = setTimeout(() => void tekenWidget(), 500)
}
export function volgWidget() {
  lijnen.subscribe(straks)
  let was = stand.get().gekoppeld
  stand.subscribe(() => {
    const nu = stand.get().gekoppeld
    if (nu !== was) straks()
    was = nu
  })
}
