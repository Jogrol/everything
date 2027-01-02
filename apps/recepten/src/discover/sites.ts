import { readRecipe, samePage, type Draft } from '@mini/shared/recipes/page'

export type SiteId = 'ottolenghi' | 'lekker' | 'leuke' | '24kitchen' | 'rutger' | 'chicks' | 'francesca'
export type Fetch = (url: string) => Promise<string>
interface Entry {
  url: string
  /** Wanneer de site hem plaatste of bijwerkte, in milliseconden. */
  at: number
}
export interface Site {
  id: SiteId
  name: string
  /** Wat er nu te vinden is, nieuwste eerst. `chance` loopt van 0 tot 1. */
  list: (get: Fetch, chance: () => number) => Promise<Entry[]>
}

const newest = (entries: Entry[]) => entries.sort((a, b) => b.at - a.at)
const time = (s: string | undefined) => Date.parse(s ?? '') || 0

export const readSitemap = (xml: string, part: string): Entry[] =>
  newest(
    xml.split('<url>').slice(1).flatMap((block) => {
      const url = /<loc>\s*([^<\s]+)/.exec(block)?.[1]?.replace(/&amp;/g, '&')
      return url?.includes(part) && !url.endsWith(part) ? [{ url, at: time(/<lastmod>([^<]+)/.exec(block)?.[1]) }] : []
    }),
  )

export const readFeed = (xml: string): Entry[] =>
  newest(
    xml.split('<item>').slice(1).flatMap((block) => {
      const url = /<link>\s*([^<\s]+)/.exec(block)?.[1]
      return url ? [{ url, at: time(/<pubDate>([^<]+)/.exec(block)?.[1]) }] : []
    }),
  )

/** Een feed heeft maar tien berichten; een willekeurige bladzijde erbij geeft oudere recepten. */
const feed = (url: string): Site['list'] => async (get, chance) => {
  const [now, older] = await Promise.all([get(url), get(`${url}?paged=${2 + Math.floor(chance() * 60)}`).catch(() => '')])
  return newest([...readFeed(now), ...readFeed(older)])
}

/** Alleen sites die hun recepten zelf klaarzetten voor andere programma's en dit niet verbieden. */
export const SITES: readonly Site[] = [
  {
    id: 'ottolenghi',
    name: 'Ottolenghi',
    list: async (get) => readSitemap(await get('https://ottolenghi.co.uk/sitemap_metaobject_pages_1.xml'), '/pages/recipes/'),
  },
  {
    id: 'lekker',
    name: 'Lekker en Simpel',
    list: feed('https://www.lekkerensimpel.com/feed/'),
  },
  {
    id: 'leuke',
    name: 'Leuke Recepten',
    list: async (get) => readSitemap(await get('https://www.leukerecepten.nl/leu_recipe-sitemap3.xml'), '/recepten/'),
  },
  {
    id: '24kitchen',
    name: '24Kitchen',
    list: async (get) => readSitemap(await get('https://www.24kitchen.nl/sitemap.xml?page=1'), '/recepten/'),
  },
  {
    id: 'rutger',
    name: 'Rutger Bakt',
    list: async (get) => readSitemap(await get('https://rutgerbakt.nl/sitemap-recepten.xml'), 'rutgerbakt.nl/'),
  },
  {
    id: 'chicks',
    name: 'Chickslovefood',
    // Hun datums worden allemaal tegelijk bijgewerkt en zeggen dus niets over wat nieuw is
    list: async (get, chance) => {
      const part = Math.floor(chance() * 4) + 1
      return readSitemap(await get(`https://chickslovefood.com/recipe-sitemap${part > 1 ? part : ''}.xml`), '/recept/').map((e) => ({ ...e, at: 0 }))
    },
  },
  {
    id: 'francesca',
    name: 'Francesca Kookt',
    list: feed('https://www.francescakookt.nl/feed/'),
  },
]

/** Deze laten automatisch ophalen niet toe, of zijn niet nagekeken. De app opent ze alleen, en haalt er niets op. */
export const ELSEWHERE = [
  { name: 'Allerhande', url: 'https://www.ah.nl/allerhande', host: /(^|\.)ah\.(nl|be)$/ },
  { name: 'Miljuschka', url: 'https://miljuschka.nl', host: /(^|\.)miljuschka\.nl$/ },
  { name: 'Culy', url: 'https://www.culy.nl', host: /(^|\.)culy\.nl$/ },
  { name: 'NYT Cooking', url: 'https://cooking.nytimes.com', host: /(^|\.)nytimes\.com$/ },
] as const

export const hostOf = (url: string) => /^https?:\/\/(?:www\.)?([^/?#:@]+)/i.exec(url)?.[1]?.toLowerCase() ?? ''

const DAY = 86400_000
/** Zo lang telt iets als nieuw en gaat het voor. */
const FRESH = 14 * DAY

/** Haalt van één site een paar recepten op die je nog niet zag. Nieuw gaat voor, daarna iets ouders. */
export async function pick(site: Site, count: number, known: ReadonlySet<string>, get: Fetch, now: number, chance: () => number = Math.random): Promise<{ drafts: Draft[]; looked: string[] }> {
  const entries = (await site.list(get, chance)).filter((e) => !known.has(samePage(e.url)))
  const fresh = entries.filter((e) => now - e.at < FRESH)
  const older = entries.filter((e) => now - e.at >= FRESH)
  const out: Draft[] = []
  const looked: string[] = []
  let answered = false
  // Niet elke pagina is een recept; na een paar keer mis is het morgen weer een dag
  for (let tries = 0; out.length < count && tries < count + 4; tries++) {
    const entry = fresh.shift() ?? older.splice(Math.floor(chance() * older.length), 1)[0]
    if (!entry) break
    looked.push(samePage(entry.url))
    // Eén kapotte pagina houdt de rest van de site niet tegen
    const draft = await get(entry.url).then((html) => readRecipe(html, entry.url), () => null)
    if (draft) answered = true
    if (draft?.image_url) out.push(draft)
  }
  // Alles mis: dan ligt het aan de verbinding, en is er niets echt bekeken
  if (looked.length && !answered) throw new Error(`${site.name} gaf geen recepten`)
  return { drafts: out, looked }
}
