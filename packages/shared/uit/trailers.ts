import type { Haal } from './types'

export interface Trailer {
  /** Het id bij YouTube. */
  id: string
  titel: string
  kanaal: string
  /** Dag waarop hij op YouTube kwam: 2026-12-23. Dat is niet de premièredatum. */
  dag: string
  beeld: string
}

/** Nederlandse kanalen staan voorop: staat een film er twee keer in, dan wint de eerste. */
export const KANALEN: [id: string, naam: string][] = [
  ['UChaGo0n7Y41eLk2CUwE62gA', 'Universal'],
  ['UC92PVJkLb7m5oiZjuWOUVSw', 'Sony Pictures'],
  ['UCJKNWegphs72HNQzmt9bsRA', 'Paramount'],
  ['UCtS8hD5lhZTgHZAKeD89CFA', 'Warner Bros.'],
  ['UCunE2B6Vifir3GMVCQFmQ6Q', 'September Film'],
  ['UCvn3uZVEskcH2U0c2bpwAEg', 'HBO Max'],
  ['UCuPivVjnfNo4mb3Oog_frZg', 'A24'],
  ['UCWOA1ZGywLbqmigxE4Qlvuw', 'Netflix'],
  ['UCi8e0iOVk1fEOogdfu4YgfA', 'Rotten Tomatoes'],
  ['UCLRlryMfL8ffxzrtqv0_k_w', 'KinoCheck'],
]

/** De feed is XML en kent alleen deze vijf tekens en nummers. */
const XML: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' }
const leesbaar = (t: string) => t.replace(/&(?:#(\d+)|(\w+));/g, (heel, nr: string, naam: string) => (nr ? String.fromCodePoint(Number(nr)) : (XML[naam] ?? heel))).trim()

const WEL = /trailer|teaser/i
/** Verzamelvideo's, aankondigingen van een trailer, games en nagesynchroniseerde versies. */
const NIET = /trailers\b|tomorrow|morgen|theme song|characters|featurette|behind the scenes|nederlands gesproken|\(NL\)|#shorts/i
const STAART = /\s*(?:[|–—:]|\s-)?\s*\b(?:(?:de|the|new|nieuwe|final|laatste|exclusive|officiële|official|BE|NL|red band)\s+)*(?:teaser|trailer)\b.*$/i

/** 'THE EXORCIST | Officiële Trailer 2 (Universal Pictures) - HD' wordt 'The Exorcist'. */
export function filmnaam(titel: string) {
  let t = titel.replace(/\s+official\s+[“"].*$/i, '').replace(STAART, '').split(/\s+\|\s+/)[0].replace(/\s*\((?:19|20)\d\d\).*$/, '').replace(/[\s|:–—-]+$/, '').trim()
  t = t.replace(/\b(?:season |S)(\d+)$/i, 'seizoen $1')
  const kern = t.replace(/seizoen \d+$/, '')
  if (kern.length > 2 && kern === kern.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
  return t.replace(/Seizoen (\d+)$/, 'seizoen $1')
}

/** Leest de openbare feed van een YouTube-kanaal: de nieuwste vijftien video's, zonder sleutel. */
export const leesFeed = (xml: string, kanaal: string): Trailer[] =>
  xml.split('<entry>').slice(1).flatMap((e) => {
    const pak = (zoek: RegExp) => zoek.exec(e)?.[1] ?? ''
    const ruw = leesbaar(pak(/<media:title>(.*?)<\/media:title>/s))
    const id = pak(/<yt:videoId>([\w-]{11})</)
    const titel = filmnaam(ruw)
    if (!id || !titel || !WEL.test(ruw) || NIET.test(ruw)) return []
    return [{ id, titel, kanaal, dag: pak(/<published>(.{10})/), beeld: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` }]
  })

const sleutel = (t: Trailer) => t.titel.toLowerCase().replace(/^the\b|\b(movie|film)\b|[^\p{L}\d]/gu, '')

/** Nieuw voor oud, elke film één keer. Wat uit de feed valt blijft bewaard, zo groeit de voorraad vanzelf. */
export function voegSamen(oud: Trailer[], nieuw: Trailer[], max = 1000) {
  const gezien = new Set<string>()
  return [...nieuw, ...oud]
    .filter((t) => !gezien.has(sleutel(t)) && gezien.add(sleutel(t)))
    .sort((a, b) => b.dag.localeCompare(a.dag))
    .slice(0, max)
}

/** Valt een kanaal uit, dan gaan de andere gewoon door. */
export async function haalTrailers(haal: Haal, oud: Trailer[] = [], kanalen = KANALEN) {
  const delen = await Promise.allSettled(kanalen.map(async ([id, naam]) => leesFeed(await haal(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`), naam)))
  return { lijst: voegSamen(oud, delen.flatMap((d) => (d.status === 'fulfilled' ? d.value : []))), mislukt: kanalen.filter((_, i) => delen[i].status === 'rejected').map((k) => k[1]) }
}
