import { unzipSync } from 'fflate'
import type { Spoor } from './vormen'

/**
 * Leest het bestand dat het horloge van een activiteit maakt (FIT, in een zip). Alleen wat Polsslag laat zien:
 * de meetpunten (bericht 20) en het pauzeren (bericht 21).
 * Opbouw: https://developer.garmin.com/fit/protocol/
 */
interface Veld {
  nr: number
  maat: number
  soort: number
}
interface Uitleg {
  bericht: number
  klein: boolean
  velden: Veld[]
  extra: number
}
type Meting = { t: number } & Partial<Record<'lat' | 'lon' | 'hoogte' | 'hart' | 'afstand' | 'snelheid', number>>

const ONGELDIG: Record<number, number> = { 0: 0xff, 1: 0x7f, 2: 0xff, 3: 0x7fff, 4: 0xffff, 5: 0x7fffffff, 6: 0xffffffff, 10: 0, 11: 0, 12: 0, 13: 0xff }
const MAAT: Record<number, number> = { 0: 1, 1: 1, 2: 1, 3: 2, 4: 2, 5: 4, 6: 4, 10: 1, 11: 2, 12: 4, 13: 1 }

function waarde(d: DataView, plek: number, v: Veld, klein: boolean): number | undefined {
  const s = v.soort & 0x1f
  // Lijsten en teksten gebruikt Polsslag niet
  if (MAAT[s] !== v.maat) return undefined
  const n =
    s === 1 ? d.getInt8(plek) : s === 3 ? d.getInt16(plek, klein) : s === 4 || s === 11 ? d.getUint16(plek, klein) : s === 5 ? d.getInt32(plek, klein) : s === 6 || s === 12 ? d.getUint32(plek, klein) : d.getUint8(plek)
  return n === ONGELDIG[s] ? undefined : n
}

export function leesFit(b: Uint8Array): Meting[] {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const kop = d.getUint8(0)
  if (kop < 12 || String.fromCharCode(b[8]!, b[9]!, b[10]!, b[11]!) !== '.FIT') throw new Error('geen FIT-bestand')
  const eind = Math.min(kop + d.getUint32(4, true), b.byteLength)
  const soorten = new Map<number, Uitleg>()
  const uit: Meting[] = []
  let p = kop
  let klok = 0
  let stil = 0
  let gepauzeerd: number | null = null

  while (p < eind) {
    const h = d.getUint8(p++)
    const kort = (h & 0x80) !== 0
    const slot = kort ? (h >> 5) & 3 : h & 15
    if (!kort && h & 0x40) {
      const klein = d.getUint8(p + 1) === 0
      const bericht = d.getUint16(p + 2, klein)
      const n = d.getUint8(p + 4)
      p += 5
      const velden: Veld[] = []
      for (let i = 0; i < n; i++, p += 3) velden.push({ nr: d.getUint8(p), maat: d.getUint8(p + 1), soort: d.getUint8(p + 2) })
      let extra = 0
      if (h & 0x20) {
        const m = d.getUint8(p++)
        for (let i = 0; i < m; i++, p += 3) extra += d.getUint8(p + 1)
      }
      soorten.set(slot, { bericht, klein, velden, extra })
      continue
    }
    const u = soorten.get(slot)
    if (!u) throw new Error('kapot FIT-bestand')
    const w: Record<number, number | undefined> = {}
    for (const v of u.velden) {
      if (p + v.maat > b.byteLength) throw new Error('afgekapt FIT-bestand')
      if (v.nr === 253 || u.bericht === 20 || u.bericht === 21) w[v.nr] = waarde(d, p, v, u.klein)
      p += v.maat
    }
    p += u.extra
    if (kort) klok += ((h & 31) - (klok & 31) + 32) & 31
    else if (w[253] !== undefined) klok = w[253]

    if (u.bericht === 21 && w[0] === 0) {
      // Klok van de activiteit: 0 is starten, 1 en 4 zijn stoppen
      if (w[1] === 0 && gepauzeerd !== null) {
        stil += klok - gepauzeerd
        gepauzeerd = null
      } else if ((w[1] === 1 || w[1] === 4) && gepauzeerd === null) gepauzeerd = klok
    }
    if (u.bericht === 20) {
      const graad = (x?: number) => (x === undefined ? undefined : (x * 180) / 2 ** 31)
      const hoogte = w[78] ?? w[2]
      const snel = w[73] ?? w[6]
      uit.push({
        t: (gepauzeerd ?? klok) - stil,
        lat: graad(w[0]),
        lon: graad(w[1]),
        hoogte: hoogte === undefined ? undefined : hoogte / 5 - 500,
        hart: w[3],
        afstand: w[5] === undefined ? undefined : w[5] / 100,
        snelheid: snel === undefined ? undefined : snel / 1000,
      })
    }
  }
  const t0 = uit[0]?.t ?? 0
  return uit.map((m) => ({ ...m, t: m.t - t0 }))
}

/** Hoelang over elke kilometer, op de meter tussen twee punten in gerekend. */
export function kilometers(metingen: Meting[]): Spoor['kms'] {
  const uit: Spoor['kms'] = []
  const P = metingen.filter((m): m is Meting & { afstand: number } => m.afstand !== undefined)
  if (P.length < 2) return uit
  let begin = P[0]!.t
  let grens = 1000
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1]!, P[i]!]
    while (b.afstand >= grens && b.afstand > a.afstand) {
      const t = a.t + ((grens - a.afstand) / (b.afstand - a.afstand)) * (b.t - a.t)
      uit.push({ sec: t - begin, m: 1000 })
      begin = t
      grens += 1000
    }
  }
  const z = P[P.length - 1]!
  const rest = z.afstand - (grens - 1000)
  if (rest >= 50) uit.push({ sec: z.t - begin, m: rest })
  return uit.map((k) => ({ sec: Math.round(k.sec), m: Math.round(k.m) }))
}

const MEEST = 400
export function maakSpoor(metingen: Meting[]): Spoor {
  const stap = Math.max(1, metingen.length / MEEST)
  const M: Meting[] = []
  for (let i = 0; i < metingen.length; i += stap) M.push(metingen[Math.floor(i)]!)
  const z = metingen[metingen.length - 1]
  if (z && M[M.length - 1] !== z) M.push(z)
  const rond = (x: number | undefined, n: number) => (x === undefined ? null : Math.round(x * 10 ** n) / 10 ** n)
  return {
    tijd: M.map((m) => m.t),
    afstand: M.map((m) => rond(m.afstand, 0)),
    hart: M.map((m) => rond(m.hart, 0)),
    hoogte: M.map((m) => rond(m.hoogte, 1)),
    snelheid: M.map((m) => rond(m.snelheid, 2)),
    plek: M.map((m) => (m.lat === undefined || m.lon === undefined ? null : [rond(m.lat, 5)!, rond(m.lon, 5)!])),
    kms: kilometers(metingen),
  }
}

/** Garmin geeft een zip met het bestand erin; soms, bij ingevoerde activiteiten, geen FIT. */
export function spoorUit(b: Uint8Array): Spoor {
  const zip = b[0] === 0x50 && b[1] === 0x4b
  const fit = zip ? Object.entries(unzipSync(b, { filter: (f) => /\.fit$/i.test(f.name) }))[0]?.[1] : b
  if (!fit) throw new Error('geen FIT in de zip')
  return maakSpoor(leesFit(fit))
}
