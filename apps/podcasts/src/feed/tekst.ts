import type { Regel } from '../model'

/** Maakt van ondertitels hele zinnen, want op het scherm staat één zin tegelijk. */
interface Stuk {
  van: number
  tot: number
  wie: string
  z: string
}

const tijd = (t: string) => t.trim().replace(',', '.').split(':').reduce((som, d) => som * 60 + Number(d), 0)
const stem = (wie: string) => wie.trim().replace(/^(speaker|spreker)[ _]?(\d+)$/i, 'Stem $2')
const schoon = (s: string) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()

/** SRT en VTT lijken genoeg op elkaar voor één lezer. */
function ondertitels(ruw: string): Stuk[] {
  const uit: Stuk[] = []
  let wie = ''
  for (const blok of ruw.replace(/\r/g, '').split(/\n{2,}/)) {
    const regels = blok.split('\n')
    const i = regels.findIndex((r) => r.includes('-->'))
    if (i < 0) continue
    const [van, tot] = regels[i]!.split('-->').map((t) => tijd(t.trim().split(/\s+/)[0]!))
    if (!Number.isFinite(van) || !Number.isFinite(tot)) continue
    let z = regels.slice(i + 1).join(' ')
    const v = z.match(/<v(?:\.[^\s>]*)?\s+([^>]+)>/)
    if (v) wie = stem(v[1]!)
    z = schoon(z)
    const naam = z.match(/^((?:speaker|spreker)[ _]?\d+|\p{Lu}[\p{L}.'-]+(?: \p{Lu}[\p{L}.'-]+){0,2}): /iu)
    // Een zin met een dubbele punt is nog geen naam: die begint met een hoofdletter en is kort
    if (naam && (/^(speaker|spreker)/i.test(naam[1]!) || /^\p{Lu}/u.test(naam[1]!))) {
      wie = stem(naam[1]!)
      z = z.slice(naam[0].length)
    }
    if (z) uit.push({ van: van!, tot: tot!, wie, z })
  }
  return uit
}
function uitJson(ruw: string): Stuk[] {
  const d = JSON.parse(ruw) as { segments?: { speaker?: string; startTime?: number; endTime?: number; body?: string }[] }
  return (d.segments ?? []).filter((x) => x.body?.trim() && Number.isFinite(x.startTime)).map((x) => ({ van: x.startTime!, tot: x.endTime ?? x.startTime! + 1, wie: stem(x.speaker ?? ''), z: schoon(x.body!) }))
}

const EINDE = /[.?!…]["'”’)]*$/
const AFKORTING = /(^|[\s(])(dr|mr|drs|prof|ir|ing|st|nr|blz|bijv|bv|enz|o\.a|d\.w\.z|m\.a\.w|t\.o\.v|\p{Lu})\.$/iu
const LANG = 110
const GELUID = /^[[(]?(muziek|music|applaus|gelach|stilte)[\])]?[.!]?$/i

export function zinnen(stukken: Stuk[]): Regel[] {
  const uit: Regel[] = []
  let z = ''
  let s = 0
  let wie = ''
  let laatst = 0
  const af = () => {
    const t = z.trim()
    if (t && !GELUID.test(t)) uit.push({ s: Math.round(s * 10) / 10, wie, z: t[0]!.toUpperCase() + t.slice(1) })
    z = ''
  }
  for (const st of stukken) {
    if (z && (st.wie !== wie || st.van - laatst > 3)) af()
    const woorden = st.z.split(' ')
    const totaal = st.z.length || 1
    let gehad = 0
    for (const w of woorden) {
      if (!z) {
        s = st.van + (st.tot - st.van) * (gehad / totaal)
        wie = st.wie
      }
      z = z ? `${z} ${w}` : w
      gehad += w.length + 1
      if ((EINDE.test(w) && !AFKORTING.test(z) && z.length > 11) || (z.length > LANG && /[,;:]$/.test(w)) || z.length > 170) af()
    }
    laatst = st.tot
  }
  af()
  return uit
}

export interface Token {
  t: string
  s: number
  e: number
  w?: string
}
/** Van losse lettergrepen naar zinnen. */
export function uitTokens(tokens: Token[]): Regel[] {
  const stukken: Stuk[] = []
  for (const k of tokens) {
    const wie = k.w ? `Stem ${k.w}` : ''
    const nu = stukken.at(-1)
    // Een spatie vooraan is een nieuw woord; anders hoort het bij het vorige
    if (!nu || /^\s/.test(k.t) || nu.wie !== wie) stukken.push({ van: k.s / 1000, tot: k.e / 1000, wie, z: k.t.trim() })
    else {
      nu.z += k.t.trim()
      nu.tot = k.e / 1000
    }
  }
  return zinnen(stukken.filter((s) => s.z))
}

export function leesTekst(ruw: string): Regel[] {
  const t = ruw.replace(/^\uFEFF/, '').trim()
  const lijst = zinnen(t.startsWith('{') ? uitJson(t) : ondertitels(t))
  if (!lijst.length) throw new Error('Geen leesbare tekst')
  return lijst
}

/** De zin die op dit moment klinkt. */
export function zinOp(regels: Regel[], plek: number) {
  let laag = 0
  let hoog = regels.length - 1
  while (laag < hoog) {
    const m = Math.ceil((laag + hoog) / 2)
    if (regels[m]!.s <= plek + 0.3) laag = m
    else hoog = m - 1
  }
  return laag
}

/**
 * Veel podcasts krijgen bij het ophalen reclame ervoor, en dan loopt de meegeleverde tekst achter. Duurt het geluid
 * langer dan de podcast opgeeft, dan gokken we dat het verschil vooraan zit. Klopt dat niet, dan zet je het zelf gelijk.
 */
export function gokVerschil(opgegeven: number, echt: number) {
  const d = echt - opgegeven
  return opgegeven > 60 && d >= 4 && d <= 150 ? Math.round(d) : 0
}
