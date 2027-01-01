import type { Bron, Haal, Voorstelling } from './types'

const LETTERS: Record<string, string> = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>', eacute: 'é', euml: 'ë', egrave: 'è', iuml: 'ï', ouml: 'ö', uuml: 'ü', rsquo: '’', lsquo: '‘', ndash: '–', hellip: '…' }
export const schoon = (html = '') =>
  html
    .replace(/<!--.*?-->|<[^>]+>/gs, ' ')
    .replace(/&(#x?[\da-f]+|\w+);/gi, (heel, c: string) => (c[0] === '#' ? String.fromCodePoint(/^#x/i.test(c) ? parseInt(c.slice(2), 16) : Number(c.slice(1))) : (LETTERS[c] ?? heel)))
    .replace(/\s+/g, ' ')
    .trim()

const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
/** 'vr 28 mei - 20:30' of 'vr 8 januari 2027 20:00 uur'. Zonder jaartal: de eerste keer vanaf vandaag. */
export function datum(tekst: string, vandaag: string): string | null {
  const m = /(\d{1,2}) ([a-z]+)\.?(?: (\d{4}))?\D+(\d{1,2}):(\d{2})/i.exec(tekst)
  if (!m) return null
  const naam = m[2].toLowerCase()
  const maand = MAANDEN.indexOf(naam === 'maart' ? 'mrt' : naam.slice(0, 3)) + 1
  if (!maand) return null
  const dag = `${String(maand).padStart(2, '0')}-${m[1].padStart(2, '0')}`
  const jaar = m[3] ?? String(Number(vandaag.slice(0, 4)) + (dag < vandaag.slice(5) ? 1 : 0))
  return `${jaar}-${dag}T${m[4].padStart(2, '0')}:${m[5]}`
}

const stand = (tekst: string): Voorstelling['status'] => (/geannuleerd|verplaatst/i.test(tekst) ? 'weg' : /uitverkocht/i.test(tekst) ? 'uit' : /laatste kaarten/i.test(tekst) ? 'bijna' : 'vrij')
const eerste = (tekst: string, zoek: RegExp) => zoek.exec(tekst)?.[1]

/** Leest pagina's tot er geen nieuwe meer komen. Nul op de eerste pagina is een fout: dan is de site veranderd. */
async function bladzijden(haal: Haal, url: (n: number) => string, blokken: (html: string) => string[], max = 40) {
  const uit: string[] = []
  for (let n = 1; n <= max; n++) {
    const nieuw = blokken(await haal(url(n))).filter((b) => !uit.includes(b))
    if (!nieuw.length) break
    uit.push(...nieuw)
  }
  if (!uit.length) throw new Error('Geen voorstellingen gevonden, de site is misschien veranderd')
  return uit
}

const VERK = 'https://www.verkadefabriek.nl'
export const verkadefabriek: Bron = {
  id: 'verkadefabriek',
  zaal: 'Verkadefabriek',
  stad: 'Den Bosch',
  async lees(haal, vandaag) {
    const blokken = await bladzijden(haal, (n) => `${VERK}/agenda?genre=cabaret&page=${n}`, (t) => t.match(/<a[^>]*href="\/agenda\/[^"]+"[^>]*>\s*<div class="article-wrapper.*?<\/a>/gs) ?? [])
    return blokken.flatMap((b) => {
      const pad = eerste(b, /href="(\/agenda\/[^"]+)"/)
      const start = datum(schoon(eerste(b, /class="date">(.*?)<\/span>/s)), vandaag)
      const titel = schoon(eerste(b, /<h3[^>]*>(.*?)<\/h3>/s))
      if (!pad || !start || !titel) return []
      return [{ id: `verkadefabriek:${pad.split('-').pop()}:${start}`, soort: 'cabaret' as const, titel, regel: schoon(eerste(b, /class="description">(.*?)<\/div>/s)), zaal: this.zaal, stad: this.stad, start, status: stand(schoon(eerste(b, /class="ticket-status">(.*?)<\/div>/s))), link: VERK + pad, beeld: [...b.matchAll(/<img[^>]*src="([^"]+)"/g)].at(-1)?.[1] }]
    })
  },
}

const PARADE = 'https://www.theateraandeparade.nl'
export const parade: Bron = {
  id: 'parade',
  zaal: 'Theater aan de Parade',
  stad: 'Den Bosch',
  async lees(haal, vandaag) {
    const blokken = await bladzijden(haal, (n) => `${PARADE}/nl/programma?page=${n}`, (t) => t.split('class="OverviewListItem').slice(1))
    return blokken.flatMap((b) => {
      const genres = [...b.matchAll(/class="tag"[^>]*>([^<]+)/g)].map((m) => m[1])
      if (!genres.includes('Cabaret')) return []
      const pad = eerste(b, /href="(\/nl\/programma\/[^"]+)"/)
      const start = datum([...b.matchAll(/class="date"[^>]*>([^<]+)/g)].map((m) => m[1]).join(' '), vandaag)
      const titel = schoon(eerste(b, /covering-link"[^>]*>(.*?)<\/a>/s))
      if (!pad || !start || !titel) return []
      const knoppen = [...b.matchAll(/class="btn btn-primary[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]).join(' ')
      return [{ id: `parade:${pad.split('/').pop()}:${start}`, soort: 'cabaret' as const, titel, regel: schoon(eerste(b, /<p class="[^"]*order-2[^>]*>(.*?)<\/p>/s)), zaal: this.zaal, stad: this.stad, start, status: stand(knoppen), link: PARADE + pad, beeld: schoon(eerste(b, /<img src="([^"]+)"/)).replace(/&width=\d+&height=\d+$/, '&width=1400&height=1400') || undefined, midden: eerste(b, /object-position:([\d.]+% [\d.]+%)/) }]
    })
  },
}

interface CarrePagina {
  nodes?: Record<string, { data?: Record<string, unknown>; relations?: { crop_of?: string } } | undefined>
  node: { relations?: { image_ad?: string | null; image_thumb?: string | null }; production_id?: string | number; data: { title?: string; heading?: string; subheading?: string; seoDescription?: string }; filters?: { genres?: string[] } }
  productions?: Record<string, { events: { id: string; start_date: string; sales_status?: string; data?: { ticketsFree?: number | null; ticketsTotal?: number | null } }[] }>
}
const CARRE = 'https://carre.nl'
export const carre: Bron = {
  id: 'carre',
  zaal: 'Carré',
  stad: 'Amsterdam',
  async lees(haal, vandaag) {
    const namen = [...new Set([...(await haal(`${CARRE}/sitemap.xml`)).matchAll(/<loc>https:\/\/carre\.nl\/voorstelling\/([^<]+)/g)].map((m) => m[1]))]
    if (!namen.length) throw new Error('Geen voorstellingen gevonden, de site is misschien veranderd')
    const uit: Voorstelling[] = []
    let mis = 0
    for (const naam of namen) {
      let p: CarrePagina
      try {
        p = JSON.parse(await haal(`${CARRE}/api/render/voorstelling/${naam}`))
      } catch (e) {
        // Eén kapotte pagina mag, een site die niet meer meewerkt niet.
        if (++mis > 3) throw e
        continue
      }
      if (!p.node?.filters?.genres?.includes('cabaret')) continue
      // De vierkante uitsnede van Carré zelf past het best op een staande kaart.
      const uitsnede = [p.node.relations?.image_ad, p.node.relations?.image_thumb].map((id) => (id ? p.nodes?.[id] : undefined)).find((n) => n?.relations?.crop_of)
      const foto = uitsnede && `https://static.carre.nl/${uitsnede.relations!.crop_of}.jpg?crop=${['width', 'height', 'x', 'y'].map((k) => uitsnede.data?.[`crop_${k}`]).join(',')}&width=1000`
      for (const e of p.productions?.[String(p.node.production_id)]?.events ?? []) {
        const start = e.start_date.slice(0, 16)
        if (start.slice(0, 10) < vandaag) continue
        const { ticketsFree: vrij, ticketsTotal: totaal } = e.data ?? {}
        const status = e.sales_status === 'cancelled' ? 'weg' : e.sales_status === 'sold_out' || vrij === 0 ? 'uit' : vrij && totaal && vrij / totaal < 0.05 ? 'bijna' : 'vrij'
        uit.push({ id: `carre:${e.id}`, soort: 'cabaret', titel: schoon(p.node.data.title ?? p.node.data.heading), regel: schoon(p.node.data.subheading || p.node.data.seoDescription), zaal: this.zaal, stad: this.stad, start, status, link: `${CARRE}/voorstelling/${naam}`, beeld: foto })
      }
    }
    return uit
  },
}

export const CABARET: Bron[] = [verkadefabriek, parade, carre]
