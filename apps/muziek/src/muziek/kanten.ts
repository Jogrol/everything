import type { Nummer } from '../spotify/vormen'

/** Hoogstens zoveel nummers op een kant, anders worden de banden te smal om aan te raken. */
const MAX_ALBUM = 7
export const PER_LIJSTKANT = 5

/** Verdeelt een album over plaatkanten: elke schijf minstens in tweeën, zoals op vinyl. */
export function albumKanten(nummers: Nummer[]): Nummer[][] {
  const schijven = new Map<number, Nummer[]>()
  for (const n of nummers) schijven.set(n.schijf, [...(schijven.get(n.schijf) ?? []), n])
  return [...schijven.values()].flatMap((schijf) => knip(schijf, schijf.length < 4 ? 1 : Math.max(2, Math.ceil(schijf.length / MAX_ALBUM))))
}

function knip<T>(rij: T[], stukken: number) {
  const uit: T[][] = []
  for (let i = 0, over = stukken; over > 0; over--) {
    const n = Math.ceil((rij.length - i) / over)
    uit.push(rij.slice(i, (i += n)))
  }
  return uit
}

export const lijstKanten = (nummers: Nummer[]) =>
  Array.from({ length: Math.ceil(nummers.length / PER_LIJSTKANT) }, (_, i) => nummers.slice(i * PER_LIJSTKANT, (i + 1) * PER_LIJSTKANT))

/** Zoekt een nummer op de plaat. Staat het er vaker op, dan wint de plek het dichtst na `vanaf`. */
export function zoekPlek(kanten: Nummer[][], uri: string, vanaf?: { kant: number; nr: number }) {
  const plekken = kanten.flatMap((k, kant) => k.flatMap((n, nr) => (n.uri === uri || n.anders === uri ? [{ kant, nr }] : [])))
  if (!vanaf) return plekken[0] ?? null
  return plekken.find((p) => p.kant > vanaf.kant || (p.kant === vanaf.kant && p.nr >= vanaf.nr)) ?? plekken[0] ?? null
}

/** Hetzelfde nummer, ook als Spotify een andere uitgave ervan speelt. */
export const zelfdeNummer = (a: Nummer, b: Nummer) =>
  a.uri === b.uri || a.anders === b.uri || b.anders === a.uri || (a.titel === b.titel && a.artiest === b.artiest)

export function zoekNummer(kanten: Nummer[][], n: Nummer, vanaf?: { kant: number; nr: number }) {
  const precies = zoekPlek(kanten, n.uri, vanaf) ?? (n.anders ? zoekPlek(kanten, n.anders, vanaf) : null)
  const lijkt = precies ? undefined : kanten.flat().find((x) => zelfdeNummer(x, n))
  return precies ?? (lijkt ? zoekPlek(kanten, lijkt.uri, vanaf) : null)
}

export const kantLetter = (kant: number) => (kant < 26 ? String.fromCharCode(65 + kant) : String(kant + 1))

export interface Band {
  buiten: number
  binnen: number
  duur: number
}

/** De groeven volgen de echte lengte van de nummers: lang nummer, brede band. */
export function banden(kant: Pick<Nummer, 'duur'>[], buiten: number, binnen: number): Band[] {
  const totaal = kant.reduce((som, n) => som + Math.max(1, n.duur), 0)
  let r = buiten
  return kant.map(({ duur }) => {
    const van = r
    r -= ((buiten - binnen) * Math.max(1, duur)) / totaal
    return { buiten: van, binnen: r, duur }
  })
}

export function straalVan(band: Band, ms: number) {
  'worklet'
  return band.buiten - (band.buiten - band.binnen) * Math.min(1, Math.max(0, ms / Math.max(1, band.duur)))
}

/** Welk nummer en welk moment ligt er onder de naald op deze afstand van het midden? */
export function plekOp(lijst: Band[], r: number) {
  'worklet'
  const laatste = lijst.length - 1
  const binnen = Math.max(lijst[laatste]!.binnen, Math.min(lijst[0]!.buiten, r))
  let nr = 0
  while (nr < laatste && binnen <= lijst[nr]!.binnen) nr++
  const b = lijst[nr]!
  return { nr, ms: Math.min(Math.max(0, b.duur - 1000), ((b.buiten - binnen) / (b.buiten - b.binnen)) * b.duur) }
}

export interface Tafel {
  /** Midden en straal van de plaat. */
  mx: number
  my: number
  r: number
  /** Draaipunt en lengte van de arm. */
  px: number
  py: number
  l: number
  /** Hoek van de arm in ruststand, 0 is recht omlaag. */
  rust: number
  /** Hoe breed de hoes is. */
  hoes: number
}

/** De hoek waarbij de naald op afstand `r` van het midden staat. */
export function armHoek(t: Tafel, r: number) {
  'worklet'
  const dx = t.mx - t.px
  const dy = t.my - t.py
  const d = Math.hypot(dx, dy)
  const cos = (d * d + t.l * t.l - r * r) / (2 * d * t.l)
  return ((Math.atan2(dy, dx) - Math.acos(Math.max(-1, Math.min(1, cos)))) * 180) / Math.PI - 90
}

/** Het ontwerp is getekend op 390 bij 844; de tafel groeit of krimpt mee. */
export function tafelVoor(breed: number, hoog: number, boven: number): Tafel {
  if (breed > hoog) {
    // Liggend is het hele scherm de draaitafel, getekend op 880 bij 400, met de plaat van rand tot rand
    const s = Math.min(hoog / 400, breed / 844)
    const x = Math.max(0, (breed - 880 * s) / 2)
    return { mx: 212 * s + x, my: hoog / 2, r: 184 * s, px: 456 * s + x, py: hoog / 2 - 134 * s, l: 272 * s, rust: 8, hoes: 104 * s }
  }
  // Plaat en hoes groeien samen; de knoppen eronder hebben altijd 225 nodig
  const s = Math.min(breed / 390, (hoog - boven - 225) / 618)
  const x = Math.max(0, breed - 390 * s)
  return { mx: 136 * s + x / 2, my: 276 * s + boven, r: 190 * s, px: 340 * s + x / 2, py: 88 * s + boven, l: 260 * s, rust: -6, hoes: 148 * s }
}

export const klok = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`

export function speelduur(ms: number) {
  const min = Math.max(1, Math.round(ms / 60000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} uur${min % 60 ? ` en ${min % 60} min` : ''}`
}

export const aantalNummers = (n: number) => (n === 1 ? '1 nummer' : `${n} nummers`)
