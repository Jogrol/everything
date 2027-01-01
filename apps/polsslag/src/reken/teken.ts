import type { Punt, Spoor } from '../garmin/vormen'

const r1 = (x: number) => Math.round(x * 10) / 10
export type XY = [x: number, y: number]
export const pad = (p: XY[]) => (p.length ? `M${p.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}` : '')
export const vlak = (p: XY[], onder: number) => (p.length > 1 ? `${pad(p)}L${r1(p[p.length - 1]![0])} ${onder}L${r1(p[0]![0])} ${onder}Z` : '')

/** Knipt een lijn waar het horloge langer dan dit aantal minuten niets mat, zodat er geen verzonnen stuk tussen komt. */
export function delen(punten: Punt[], gat = 12): Punt[][] {
  const uit: Punt[][] = []
  for (const p of punten) {
    const laatste = uit[uit.length - 1]
    if (laatste && p[0] - laatste[laatste.length - 1]![0] <= gat) laatste.push(p)
    else uit.push([p])
  }
  return uit
}
/** Het meetpunt dat het dichtst bij deze minuut ligt. Punten staan op volgorde. */
export function dichtbij(punten: Punt[], m: number): Punt | undefined {
  let a = 0
  let b = punten.length - 1
  if (b < 0) return undefined
  while (b - a > 1) {
    const c = (a + b) >> 1
    if (punten[c]![0] <= m) a = c
    else b = c
  }
  return Math.abs(punten[a]![0] - m) <= Math.abs(punten[b]![0] - m) ? punten[a] : punten[b]
}
/** De lijn binnen een stukje van de dag, met een punt precies op beide randen. */
export function tussen(punten: Punt[], van: number, tot: number): Punt[] {
  const rand = (m: number): Punt | null => {
    const i = punten.findIndex((p) => p[0] >= m)
    if (i < 0) return null
    const [a, b] = [punten[i - 1], punten[i]!]
    if (!a || b[0] === m) return b[0] === m ? b : null
    return [m, a[1] + ((b[1] - a[1]) * (m - a[0])) / (b[0] - a[0])]
  }
  return [rand(van), ...punten.filter((p) => p[0] > van && p[0] < tot), rand(tot)].filter((p): p is Punt => !!p)
}

/** Past een route in een vak, met noord boven en de verhoudingen zoals op de kaart. */
export function pasRoute(plek: Spoor['plek'], breed: number, hoog: number, rand: number): (XY | null)[] {
  const P = plek.filter((p) => p !== null)
  if (P.length < 2) return plek.map(() => null)
  const k = Math.cos((P[0]![0] * Math.PI) / 180)
  const x = P.map((p) => p[1] * k)
  const y = P.map((p) => -p[0])
  const [x0, x1, y0, y1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]
  const s = Math.min((breed - 2 * rand) / (x1 - x0 || 1e-9), (hoog - 2 * rand) / (y1 - y0 || 1e-9))
  return plek.map((p) => p && [breed / 2 + (p[1] * k - (x0 + x1) / 2) * s, hoog / 2 + (-p[0] - (y0 + y1) / 2) * s])
}
/** Het kleine tekeningetje bij een activiteit: de route, of anders de hartslag. Altijd uit de echte meting. */
export function glief(spoor: Spoor, maat = 100): string {
  const r = pasRoute(spoor.plek, maat, maat, 12).filter((p) => p !== null)
  // Een loopband geeft soms een handvol punten op dezelfde plek
  if (r.length > 10) return pad(r)
  const h = spoor.hart.map((v, i): XY => [i, v ?? 0]).filter((p) => p[1])
  if (h.length < 2) return ''
  return pad(pas(h, 8, maat - 8, maat * 0.25, maat * 0.75))
}
/** Rekt punten uit tot ze een vak vullen; hoog is boven. */
export function pas(p: XY[], x0: number, x1: number, boven: number, onder: number, om = false): XY[] {
  const xs = p.map((q) => q[0])
  const ys = p.map((q) => q[1])
  const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return p.map(([x, y]) => {
    const h = d === c ? 0.5 : (y - c) / (d - c)
    return [x0 + ((x - a) / (b - a || 1)) * (x1 - x0), onder - (om ? 1 - h : h) * (onder - boven)]
  })
}
/** Lopend gemiddelde, want de snelheid van een horloge trilt. `null` blijft `null`. */
export function glad(v: (number | null)[], straal: number): (number | null)[] {
  return v.map((x, i) => {
    if (x === null) return null
    const w = v.slice(Math.max(0, i - straal), i + straal + 1).filter((y) => y !== null)
    return w.reduce((a, b) => a + b, 0) / w.length
  })
}
