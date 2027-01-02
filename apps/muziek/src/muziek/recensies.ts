import { plain } from '@mini/shared/agent/find'

/** Leest de openbare feeds van muzieksites: wie schrijft over welk album. De tekst zelf bewaren we niet, alleen de link ernaartoe. */
export interface Vermelding {
  artiest: string
  /** Leeg als de kop alleen de artiest noemt; dan gaat het om het nieuwste album. */
  titel: string | null
  bron: string
  link: string
  /** Wanneer het stuk verscheen. */
  op: number
  /** Artiesten die het stuk ook noemt, als de site ze als trefwoord geeft. */
  genoemd: string[]
  /** De aankondiging, alleen om namen in te zoeken. */
  tekst: string
  /** Een terugblik op een oud album. */
  terug?: boolean
}
/** Scheidt namen als een kop niet zegt wie van hen het album maakte. */
export const SAMEN = '\n'
interface Stuk {
  kop: string
  soorten: string[]
  tekst: string
  link: string
}
type Gevonden = { artiest: string; titel: string | null; terug?: boolean } | null
export interface Bron {
  naam: string
  url: string
  lees: (s: Stuk) => Gevonden
}

const TEKENS: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }
const teken = (code: number) => (code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '')
const ontsnap = (t: string) => t.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (heel, hex: string, nr: string, naam: string) => (hex ? teken(parseInt(hex, 16)) : nr ? teken(Number(nr)) : (TEKENS[naam] ?? heel)))
/** Koppen staan soms dubbel verpakt, met opmaak erin. */
const schoon = (t: string) => ontsnap(ontsnap(t.replace(/<!\[CDATA\[|\]\]>/g, ''))).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

const streep = (kop: string): Gevonden => {
  const m = /^(.+?)\s+[–—-]\s+(.+)$/.exec(kop)
  return m && { artiest: m[1]!, titel: m[2]! }
}
const dubbelpunt = (kop: string): Gevonden => {
  const m = /^(.+?):\s+(.+)$/.exec(kop)
  return m && { artiest: m[1]!, titel: m[2]! }
}
/** Staat er alleen een titel in de kop, dan zegt het adres wie het is: /reviews/albums/artiest-titel/. */
const uitAdres = (kop: string, link: string): Gevonden => {
  const eind = plain(/\/albums\/(?:\d+-)?([^/]+)\/?$/.exec(link)?.[1] ?? '')
  const titel = plain(kop.replace(/['’]/g, ''))
  return titel && eind.endsWith(` ${titel}`) ? { artiest: eind.slice(0, -titel.length).trim(), titel: kop } : null
}
/** Stereogum zet artiest en titel achter elkaar; de trefwoorden vertellen waar de naam ophoudt. */
const metTrefwoord = (rest: string, soorten: string[]): Gevonden => {
  const artiest = soorten.filter((s) => rest.toLowerCase().replace(/’/g, "'").startsWith(`${s.toLowerCase().replace(/’/g, "'")} `)).sort((a, b) => b.length - a.length)[0]
  return artiest ? { artiest, titel: rest.slice(artiest.length).trim() } : null
}
const stereogum = ({ kop, soorten }: Stuk): Gevonden => {
  const nieuw = /^(?:Album Of The Week|Premature Evaluation): (.+)$/i.exec(kop)
  if (nieuw) return metTrefwoord(nieuw[1]!, soorten)
  const oud = /^(.+) Turns \d+$/i.exec(kop)
  // Bij een jubileum staat alleen de titel in de kop; de artiest is het trefwoord dat Spotify straks bevestigt
  if (oud && soorten.includes('The Anniversary')) return { artiest: soorten.filter((s) => !/^(Reviews|The Anniversary)$/.test(s)).join(SAMEN), titel: oud[1]!, terug: true }
  return null
}

export const BRONNEN: Bron[] = [
  {
    naam: '3voor12',
    url: 'https://3voor12.vpro.nl/rss.xml',
    lees: ({ kop, soorten }) => {
      if (!soorten.some((s) => /^album van de/i.test(s))) return null
      const week = /^Album van de week \(\d+\):\s*(.+)$/i.exec(kop)
      return week ? (streep(week[1]!) ?? { artiest: week[1]!, titel: null }) : streep(kop.replace(/^Album van de dag:\s*/i, ''))
    },
  },
  { naam: 'Pitchfork', url: 'https://pitchfork.com/feed/feed-album-reviews/rss', lees: ({ kop, link }) => uitAdres(kop, link) ?? dubbelpunt(kop) ?? streep(kop) },
  { naam: 'The Guardian', url: 'https://www.theguardian.com/tone/albumreview/rss', lees: ({ kop }) => dubbelpunt(kop.replace(/\s+(?:album )?review\b.*$/i, '').replace(/\s+[–—|].*$/, '')) },
  { naam: 'Stereogum', url: 'https://stereogum.com/category/reviews/feed/', lees: stereogum },
  { naam: 'Stereogum', url: 'https://stereogum.com/category/album-of-the-week/feed/', lees: stereogum },
  {
    naam: 'The Quietus',
    url: 'https://thequietus.com/feed',
    lees: ({ kop, soorten }) => {
      if (soorten.includes('Reviews')) return streep(kop)
      const oud = soorten.includes('Anniversary') && /^(.+) by (.+) at \d+$/i.exec(kop)
      return oud ? { artiest: oud[2]!, titel: oud[1]!, terug: true } : null
    },
  },
  {
    naam: 'Bandcamp Daily',
    url: 'https://daily.bandcamp.com/feed',
    lees: ({ kop, soorten }) => {
      const m = soorten.includes('Album of the Day') && /^(.+), [“"](.+)[”"]$/.exec(kop)
      return m ? { artiest: m[1]!, titel: m[2]! } : null
    },
  },
  {
    // Recensies staan ook in het Engels op de site; nieuws herken je aan het adres
    naam: 'Written in Music',
    url: 'https://writteninmusic.com/feed/',
    lees: ({ kop, link }) => (/\/albumrecensie\//.test(link) && !/\(EN\)$/.test(kop) ? streep(kop) : null),
  },
  {
    naam: 'Aquarium Drunkard',
    url: 'https://aquariumdrunkard.com/feed/',
    lees: ({ kop, soorten }) => {
      const m = /^(.+?) :: (.+)$/.exec(kop)
      // De artiest staat ook bij de trefwoorden; mixtapes, films en radio vallen zo af
      if (!m || soorten.some((s) => /^(Holiday|Mixtapes|SIRIUS|RFAD|Videodrome|Membership|Year In Review)$/i.test(s)) || !soorten.some((s) => ` ${plain(m[1]!)} `.includes(` ${plain(s)} `))) return null
      return { artiest: m[1]!, titel: soorten.includes('The AD Interview') ? null : m[2]! }
    },
  },
]

export const leesFeed = (xml: string, bron: Bron): Vermelding[] =>
  xml.split(/<item[\s>]/).slice(1).flatMap((ruw) => {
    const pak = (wat: string) => schoon(new RegExp(`<${wat}(?:\\s[^>]*)?>([\\s\\S]*?)</${wat}>`).exec(ruw)?.[1] ?? '')
    const soorten = [...ruw.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map((m) => schoon(m[1]!))
    const link = pak('link')
    const stuk = { kop: pak('title'), soorten, tekst: pak('description'), link }
    const wat = bron.lees(stuk)
    if (!wat?.artiest || !/^https:\/\//.test(link) || /^various artists$/i.test(wat.artiest)) return []
    return [{ ...wat, bron: bron.naam, link, op: Date.parse(pak('pubDate')) || 0, genoemd: bron.naam === 'Stereogum' ? soorten : [], tekst: stuk.tekst }]
  })

export const sleutel = (artiest: string, titel: string | null) => `${plain(artiest)}|${titel === null ? '' : plain(titel)}`
