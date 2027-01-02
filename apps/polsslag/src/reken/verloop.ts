import { datumTekst, maandNaam, plus, vandaag, verschil } from '../garmin/datum'
import type { Dag, Dagen } from '../garmin/vormen'
import { nl, uurMin } from './tekst'

export interface Maat {
  naam: string
  eenheid: string
  van: (d: Dag) => number | undefined
  toon: (v: number) => string
  /** Hoeveelheden krijgen staven vanaf nul, metingen een lijn. */
  staaf?: boolean
  /** Loopt door de dag op, dus vandaag telt nog niet mee in het gemiddelde. */
  telt?: boolean
}
const heel = (v: number) => nl(Math.round(v))
const een = (v: number) => nl(v, 1)
export const MATEN = {
  rust: { naam: 'Hartslag in rust', eenheid: 'per min', van: (d) => d.rust, toon: heel },
  slaap: { naam: 'Slaap', eenheid: 'u', van: (d) => d.nacht?.duur, toon: uurMin, staaf: true },
  stappen: { naam: 'Stappen', eenheid: '', van: (d) => d.stappen, toon: heel, staaf: true, telt: true },
  variatie: { naam: 'Variatie', eenheid: 'ms', van: (d) => d.variatie, toon: heel },
  vo2: { naam: 'VO₂ max', eenheid: '', van: (d) => d.vo2, toon: een },
  energie: { naam: 'Energie', eenheid: '', van: (d) => d.energie, toon: heel },
  stress: { naam: 'Stress', eenheid: '', van: (d) => d.stress, toon: heel },
  score: { naam: 'Slaapscore', eenheid: '', van: (d) => d.nacht?.score, toon: heel },
  calorieen: { naam: 'Calorieën', eenheid: '', van: (d) => d.calorieen, toon: heel, staaf: true, telt: true },
  intensief: { naam: 'Actieve minuten', eenheid: 'min', van: (d) => d.intensief, toon: heel, staaf: true, telt: true },
  verdiepingen: { naam: 'Trappen', eenheid: '', van: (d) => d.verdiepingen, toon: heel, staaf: true, telt: true },
  adem: { naam: 'Adem', eenheid: 'per min', van: (d) => d.nacht?.adem, toon: een },
  zuurstof: { naam: 'Zuurstof', eenheid: '%', van: (d) => d.nacht?.zuurstof, toon: heel },
} satisfies Record<string, Maat>
export type MaatId = keyof typeof MATEN
export const maat = (id: MaatId): Maat => MATEN[id]
export type Span = 'maand' | 'jaar' | 'alles'

export interface Verloop {
  punten: { naam: string; v: number | null }[]
  gemiddeld: number | null
  zin: string
  assen: [string, string, string]
}
const gem = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)
const maandVan = (iso: string, n: number) => {
  const k = +iso.slice(0, 4) * 12 + +iso.slice(5, 7) - 1 + n
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`
}
const maandenTussen = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7)

/** Het begin van wat er staat, voor "Alles". */
export const eersteDag = (dagen: Dagen) => Object.keys(dagen).reduce((a, b) => (b < a ? b : a), '9999')

/** Loopt tot en met `tot`, als je vanaf een eerdere dag kijkt. Alleen de echte dag van vandaag heet zo en telt nog niet mee. */
export function verloop(dagen: Dagen, id: MaatId, span: Span, nu = vandaag(), tot = nu): Verloop {
  const m = maat(id)
  const lees = (d: string) => {
    const x = dagen[d]
    return x && m.van(x)
  }
  if (span === 'maand') {
    const datums = Array.from({ length: 30 }, (_, i) => plus(tot, i - 29))
    const punten = datums.map((d) => ({ naam: d === nu ? 'Vandaag' : datumTekst(d, nu), v: lees(d) ?? null }))
    const mee = punten.map((p, i) => (m.telt && datums[i] === nu ? null : p.v))
    const kort = (d: string) => `${+d.slice(8)} ${maandNaam(d).slice(0, 3)}`
    return { punten, gemiddeld: gem(mee.filter((v) => v !== null)), zin: vergelijk(m, mee.slice(0, 15), mee.slice(15), 4, 'de twee weken ervoor'), assen: [kort(datums[0]!), kort(datums[15]!), tot === nu ? 'nu' : kort(tot)] }
  }
  const eerst = eersteDag(dagen)
  const aantal = span === 'jaar' ? 12 : Math.max(2, maandenTussen(eerst, tot) + 1)
  const maanden = Array.from({ length: aantal }, (_, i) => maandVan(tot, i - aantal + 1))
  const plek = new Map(maanden.map((x, i) => [x, i]))
  const bak: number[][] = maanden.map(() => [])
  for (const d of Object.keys(dagen)) {
    const i = plek.get(d.slice(0, 7))
    const v = i === undefined || (m.telt && d === nu) ? undefined : lees(d)
    if (v !== undefined) bak[i!]!.push(v)
  }
  const punten = maanden.map((x, i) => ({ naam: maandNaam(`${x}-01`) + (x.slice(0, 4) === nu.slice(0, 4) ? '' : ` ${x.slice(0, 4)}`), v: gem(bak[i]!) }))
  const plat = (a: number[][]) => a.flat()
  const kort = (x: string) => (span === 'jaar' ? maandNaam(`${x}-01`).slice(0, 3) : x.slice(0, 4))
  const zin =
    span === 'jaar'
      ? vergelijk(m, plat(bak.slice(0, 6)), plat(bak.slice(6)), 20, 'het halfjaar ervoor')
      : aantal < 24
        ? ''
        : vergelijk(m, plat(bak.slice(0, 12)), plat(bak.slice(-12)), 20, 'in het eerste jaar')
  return { punten, gemiddeld: gem(plat(bak)), zin, assen: [kort(maanden[0]!), kort(maanden[Math.floor(aantal / 2)]!), kort(maanden[aantal - 1]!)] }
}

/** Eén zin over de tweede helft tegenover de eerste. Te weinig dagen, dan zegt hij niets. */
function vergelijk(m: Maat, eerst: (number | null)[], later: (number | null)[], genoeg: number, waarmee: string) {
  const a = eerst.filter((v) => v !== null)
  const b = later.filter((v) => v !== null)
  if (a.length < genoeg || b.length < genoeg) return ''
  const v = gem(b)! - gem(a)!
  const t = m.toon === uurMin ? `${Math.round(Math.abs(v))} min` : m.toon(Math.abs(v))
  if (!/[1-9]/.test(t)) return 'Gelijk gebleven'
  return `${t} ${v < 0 ? 'lager' : 'hoger'} dan ${waarmee}`
}

/** De laatste meting van de afgelopen maand. */
export function laatste(dagen: Dagen, id: MaatId, nu = vandaag()) {
  for (let i = 0; i < 30; i++) {
    const d = dagen[plus(nu, -i)]
    const v = d && maat(id).van(d)
    if (v !== undefined) return v
  }
  return undefined
}
export const reeksRust = (dagen: Dagen, nu: string) => Array.from({ length: 30 }, (_, i) => dagen[plus(nu, i - 29)]?.rust ?? null)
export const heeftAlles = (dagen: Dagen, nu = vandaag()) => {
  const e = eersteDag(dagen)
  return e !== '9999' && verschil(e, nu) > 400
}
