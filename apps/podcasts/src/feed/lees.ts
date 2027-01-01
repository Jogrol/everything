import { kortNaam, type Aflevering, type Hoofdstuk, type Podcast } from '../model'

/** Leest de feed van een podcast. Feeds zijn soms 8 MB en niet altijd netjes, dus we zoeken per veld en struikelen nergens over. */

const NAMEN: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', eacute: 'é', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', egrave: 'è', euro: '€' }
export const ontcijfer = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (heel, c: string) => {
    if (c[0] !== '#') return NAMEN[c] ?? heel
    const n = c[1] === 'x' || c[1] === 'X' ? parseInt(c.slice(2), 16) : Number(c.slice(1))
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''
  })

function veld(stuk: string, naam: string): string {
  const begin = stuk.search(new RegExp(`<${naam}[\\s>]`))
  if (begin < 0) return ''
  const open = stuk.indexOf('>', begin)
  if (open < 0 || stuk[open - 1] === '/') return ''
  const eind = stuk.indexOf(`</${naam}>`, open)
  if (eind < 0) return ''
  const ruw = stuk.slice(open + 1, eind).trim()
  const cdata = ruw.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/)
  return (cdata ? cdata[1]! : ontcijfer(ruw)).trim()
}
function kenmerk(tag: string, naam: string) {
  const m = tag.match(new RegExp(`\\s${naam}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`))
  return m ? ontcijfer(m[1] ?? m[2] ?? '').trim() : ''
}
const tags = (stuk: string, naam: string) => stuk.match(new RegExp(`<${naam}(\\s[^>]*)?>`, 'g')) ?? []

/** Gewone tekst uit een omschrijving met opmaak, zonder de vaste voetregels van de aanbieder. */
export function plat(html: string, lang = 700) {
  const t = ontcijfer(
    html
      .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
      .replace(/<\s*(br|\/p|\/li|\/div|\/h\d)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/See (https?:\/\/)?omnystudio\.com\/listener for privacy information\.?/gi, '')
    .replace(/Hosted (on|by) Acast\. See (https?:\/\/)?acast\.com\/privacy for more information\.?/gi, '')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (t.length <= lang) return t
  const knip = t.slice(0, lang)
  return `${knip.slice(0, Math.max(knip.lastIndexOf(' '), lang - 40))}…`
}

/** "1:02:03", "62:03" of "3723" */
export function seconden(t: string) {
  const delen = t.trim().split(':').map(Number)
  if (!t.trim() || delen.some((d) => !Number.isFinite(d))) return 0
  return Math.round(delen.reduce((som, d) => som * 60 + d, 0))
}

const GOED = ['srt', 'subrip', 'vtt', 'json']
function tekstVan(item: string): Aflevering['tekst'] {
  const keus = tags(item, 'podcast:transcript')
    .map((t) => ({ url: kenmerk(t, 'url'), soort: kenmerk(t, 'type').toLowerCase() }))
    .map((t) => ({ ...t, rang: GOED.findIndex((g) => t.soort.includes(g) || t.url.toLowerCase().includes(`.${g}`)) }))
    .filter((t) => /^https?:/.test(t.url) && t.rang >= 0)
    .sort((a, b) => a.rang - b.rang)[0]
  return keus && { url: keus.url, soort: keus.soort }
}
function hoofdstukkenVan(item: string): Aflevering['hfd'] {
  const hier: Hoofdstuk[] = tags(item, 'psc:chapter').map((t) => ({ s: seconden(kenmerk(t, 'start').replace(/\.\d+$/, '')), naam: kenmerk(t, 'title') }))
  if (hier.length > 1) return hier.filter((h) => h.naam)
  const url = kenmerk(tags(item, 'podcast:chapters')[0] ?? '', 'url')
  return /^https?:/.test(url) ? url : undefined
}

const HOOGSTENS = 200

export function leesFeed(xml: string, feed: string, id = kortNaam(feed)): { podcast: Podcast; afleveringen: Aflevering[] } {
  const eerste = xml.indexOf('<item')
  if (!/<(rss|rdf:RDF|channel)/.test(xml.slice(0, 5000)) && eerste < 0) throw new Error('Dit is geen podcast')
  const kop = eerste < 0 ? xml : xml.slice(0, eerste) + xml.slice(xml.lastIndexOf('</item>'))
  const hoes = kenmerk(tags(kop, 'itunes:image')[0] ?? '', 'href') || veld(veld(kop, 'image') ? kop.slice(kop.search(/<image[\s>]/)) : '', 'url')
  const podcast: Podcast = {
    id,
    naam: plat(veld(kop, 'title'), 120),
    maker: plat(veld(kop, 'itunes:author'), 80),
    over: plat(veld(kop, 'description') || veld(kop, 'itunes:summary'), 400),
    feed,
    hoes,
  }
  const lijst: Aflevering[] = []
  const gehad = new Set<string>()
  for (let i = eerste; i >= 0; ) {
    const eind = xml.indexOf('</item>', i)
    if (eind < 0) break
    const item = xml.slice(i, eind)
    i = xml.indexOf('<item', eind)
    const url = tags(item, 'enclosure').map((t) => (/audio|^$/.test(kenmerk(t, 'type')) || /\.(mp3|m4a)/.test(t) ? kenmerk(t, 'url') : '')).find(Boolean)
    if (!url || !/^https?:/.test(url)) continue
    const sleutel = `${id}:${kortNaam(veld(item, 'guid') || url)}`
    if (gehad.has(sleutel)) continue
    gehad.add(sleutel)
    const eigen = kenmerk(tags(item, 'itunes:image')[0] ?? '', 'href')
    const tekst = tekstVan(item)
    const hfd = hoofdstukkenVan(item)
    lijst.push({
      id: sleutel,
      pod: id,
      titel: plat(veld(item, 'title') || veld(item, 'itunes:title'), 200) || 'Zonder titel',
      om: Date.parse(veld(item, 'pubDate')) || 0,
      duur: seconden(veld(item, 'itunes:duration')),
      url,
      over: plat(veld(item, 'description') || veld(item, 'content:encoded') || veld(item, 'itunes:summary')),
      ...(eigen && eigen !== hoes ? { hoes: eigen } : {}),
      ...(tekst ? { tekst } : {}),
      ...(hfd ? { hfd } : {}),
    })
  }
  if (!podcast.naam) throw new Error('Dit is geen podcast')
  return { podcast, afleveringen: lijst.sort((a, b) => b.om - a.om).slice(0, HOOGSTENS) }
}

/** Hoofdstukken van een eigen adres (Podcasting 2.0). */
export function leesHoofdstukken(json: string): Hoofdstuk[] {
  const lijst = (JSON.parse(json) as { chapters?: { startTime?: number; title?: string; toc?: boolean }[] }).chapters ?? []
  return lijst.filter((h) => h.title && h.toc !== false && Number.isFinite(h.startTime)).map((h) => ({ s: Math.floor(h.startTime!), naam: h.title!.trim() })).sort((a, b) => a.s - b.s)
}
