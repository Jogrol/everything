import type { Bron, Haal, HalveLijst, Voorstelling } from './types'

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

const stand = (tekst: string): Voorstelling['status'] => (/geannuleerd|verplaatst|afgelast/i.test(tekst) ? 'weg' : /uitverkocht/i.test(tekst) ? 'uit' : /laatste kaarten/i.test(tekst) ? 'bijna' : 'vrij')
const eerste = (tekst: string, zoek: RegExp) => zoek.exec(tekst)?.[1]

/** Leest losse pagina's. Na drie missers houdt het op: dan ligt het aan de verbinding. */
function losse(haal: Haal) {
  let missers = 0
  return {
    klaar: (lijst: Voorstelling[]) => {
      if (missers) throw Object.assign(new Error('Niet elke pagina was te lezen'), { lijst }) satisfies HalveLijst
      return lijst
    },
    lees: async (url: string) => (missers >= 3 ? null : haal(url).catch(() => (missers++, null))),
  }
}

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

/** Zalen zetten ook feesten, films en quizzen tussen de concerten. */
const GEEN_CONCERT = /\b(disco|b-movie|film|quiz\w*|\w+quiz|borrel|talk|podcast|workshop|korendagen|lezing|dance again)\b/i
/** Dit staat soms alleen in de regel eronder. */
const FEEST = /clubnacht|\bcomed(y|ians?)\b|\bdj[- ]special\b/i

/** '2027-03-12T18:30:00+00:00' wordt de tijd in Nederland. */
export const hierTijd = (iso: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(' ', 'T')

const PARADISO = 'https://www.paradiso.nl'
export const paradiso: Bron = {
  id: 'paradiso',
  zaal: 'Paradiso',
  stad: 'Amsterdam',
  // De voorpagina heeft de komende twee weken en wat net bekend is. De rest komt pas door te klikken.
  vultAan: true,
  async lees(haal, vandaag) {
    const html = await haal(`${PARADISO}/`)
    const tekst = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1]) as string).join('')
    const uit = new Map<string, Voorstelling>()
    for (const b of tekst.split('"uri":"programma/').slice(1)) {
      const lees = (naam: string) => {
        const ruw = eerste(b, new RegExp(`"${naam}":("(?:[^"\\\\]|\\\\.)*")`))
        return ruw ? schoon(JSON.parse(ruw)) : ''
      }
      const pad = eerste(b, /^([^"]+)"/)
      const titel = lees('title')
      const begin = lees('startDateTime')
      if (!pad || !titel || !begin) continue
      const start = hierTijd(begin)
      const soorten = eerste(b, /"eventType":\[(.*?)\]/)
      // Niet elke regel noemt zijn soort; wat zo laat begint is een clubnacht
      if (start.slice(0, 10) < vandaag || GEEN_CONCERT.test(titel) || start.slice(11) >= '23' || start.slice(11) < '06' || (soorten && !/"Concert"/.test(soorten))) continue
      // Nieuwere foto's hebben een nummer in hun adres, dus dat nemen we over
      const foto = eerste(b, /https:\/\/assets\.paradiso\.nl\/images\/transforms\/event\/[^/"]+\/((?:\d+\/)?[^/"]+\.(?:jpe?g|png))"/i)
      const id = `paradiso:${pad.split('/').pop()}`
      const was = uit.get(id)
      uit.set(id, { id, soort: 'concert', titel, regel: lees('subtitle') || was?.regel || '', zaal: eerste(b, /"location":[[{]+[^}]*?"title":"([^"]+)"/) ?? this.zaal, stad: this.stad, start, status: lees('eventStatus') === 'cancelled' ? 'weg' : /yes|uitverkocht/i.test(lees('soldOut')) ? 'uit' : (was?.status ?? 'vrij'), link: `${PARADISO}/programma/${pad}`, beeld: foto ? `https://assets.paradiso.nl/images/transforms/event/_1392x1740_crop_center-center_none/${encodeURI(decodeURI(foto))}` : was?.beeld })
    }
    if (!uit.size) throw new Error('Geen concerten gevonden, de site is misschien veranderd')
    return [...uit.values()]
  },
}

const TWEE = 'https://www.willem-twee.nl'
const TWEE_ZALEN: Record<string, string> = { Poppodium: 'Willem Twee', Toonzaal: 'De Toonzaal' }
export const willemTwee: Bron = {
  id: 'willemtwee',
  zaal: 'Willem Twee',
  stad: 'Den Bosch',
  async lees(haal, vandaag) {
    const blokken = await bladzijden(haal, (n) => `${TWEE}/alle-activiteiten?page=${n}`, (t) => t.split('<div class="article-wrapper').slice(1))
    return blokken.flatMap((b) => {
      const pad = eerste(b, /href="(\/alle-activiteiten\/[^"]+)"/)
      const start = datum(schoon(eerste(b, /class="article-date">(.*?)<\/span>/s)), vandaag)
      const titel = schoon(eerste(b, /class="article-title">(.*?)<\/h4>/s))
      const regel = schoon(eerste(b, /class="article-subtitle">(.*?)<\/h6>/s))
      const plek = schoon(eerste(b, /class="tag">(.*?)<\/span>/s))
      const genre = schoon(eerste(b, /class="article-genre">(.*?)<\/span>/s))
      if (!pad || !start || !titel || !genre || plek === 'Kunstruimte' || GEEN_CONCERT.test(titel)) return []
      const labels = [...b.matchAll(/class="(?:tag|btn btn-primary)">([^<]*)/g)].map((m) => m[1]).join(' ')
      return [{ id: `willemtwee:${pad.split('/').pop()}:${start}`, soort: 'concert' as const, titel, regel: /uitverkocht/i.test(regel) ? genre : regel || genre, zaal: TWEE_ZALEN[plek] ?? plek, stad: this.stad, start, status: stand(`${labels} ${regel}`), link: TWEE + pad, beeld: schoon(eerste(b, /<img[^>]*src="([^"]+)"/)) || undefined }]
    })
  },
}

const MELKWEG = 'https://www.melkweg.nl'
interface MelkwegAvond {
  id: string
  attributes: { name: string; subtitle?: string | null; profile?: string; startDate: string; isCancelled?: boolean; isPrivateEvent?: boolean; isSoldOut?: boolean; status?: string; tags?: string[]; url: string; media?: { featuredImage?: { filename?: string }[] } }
}
export const melkweg: Bron = {
  id: 'melkweg',
  zaal: 'Melkweg',
  stad: 'Amsterdam',
  async lees(haal, vandaag) {
    const html = await haal(`${MELKWEG}/nl/agenda/`)
    const blokken = (JSON.parse(eerste(html, /id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s) ?? '{}').props?.pageProps?.pageData?.attributes?.content ?? []) as { attributes?: { initialEvents?: MelkwegAvond[] } }[]
    const avonden = blokken.flatMap((b) => b.attributes?.initialEvents ?? [])
    if (!avonden.length) throw new Error('Geen concerten gevonden, de site is misschien veranderd')
    return avonden.flatMap(({ id, attributes: a }) => {
      const start = hierTijd(a.startDate)
      if (a.profile !== 'Concert' || a.isPrivateEvent || FEEST.test(`${a.name} ${a.subtitle ?? ''} ${(a.tags ?? []).join(' ')}`) || start.slice(0, 10) < vandaag) return []
      const foto = a.media?.featuredImage?.[0]?.filename
      const status = a.isCancelled ? 'weg' : a.isSoldOut ? 'uit' : stand(a.status ?? '')
      return [{ id: `melkweg:${id}`, soort: 'concert' as const, titel: schoon(a.name), regel: schoon(a.subtitle ?? '') || (a.tags ?? []).slice(0, 3).join(', '), zaal: this.zaal, stad: this.stad, start, status: status === 'weg' && /verplaatst/i.test(a.status ?? '') && !a.isCancelled ? 'vrij' : status, link: MELKWEG + a.url, beeld: foto && encodeURI(decodeURI(foto)).replace('melkweg.nl/eventpages/', 'melkweg.nl/scaled/width:1000_height:/eventpages/') }]
    })
  },
}

const ZIGGO = 'https://www.ziggodome.nl'
interface ZiggoAvond {
  id: string
  /** In wereldtijd, zonder dat erbij staat: '2027-01-16 19:00:00' is acht uur 's avonds. */
  showDate: string
  showTimeUnknown?: number
  showState?: string
  privateEvent?: number
  performerName?: string
  preview?: string | null
  salesUrl?: string | null
  genres?: string | null
  event?: { title?: string | null; youtubeUrl?: string | null } | null
  artistImage?: { assetFileSas?: string } | null
}
export const ziggo: Bron = {
  id: 'ziggo',
  zaal: 'Ziggo Dome',
  stad: 'Amsterdam',
  async lees(haal, vandaag) {
    const avonden: ZiggoAvond[] = []
    for (let n = 0; n < 10; n++) {
      const { data, pagination } = JSON.parse(await haal(`${ZIGGO}/api/agenda/aankomend/?limit=50&offset=${n * 50}`)) as { data?: ZiggoAvond[]; pagination?: { hasMore?: boolean } }
      avonden.push(...(data ?? []))
      if (!pagination?.hasMore) break
    }
    if (!avonden.length) throw new Error('Geen concerten gevonden, de site is misschien veranderd')
    return avonden.flatMap((a) => {
      const start = hierTijd(`${a.showDate.replace(' ', 'T')}Z`).slice(0, a.showTimeUnknown ? 10 : undefined)
      const genres = (JSON.parse(a.genres || '[]') as { name: string }[]).map((g) => g.name)
      const muziek = genres.filter((g) => !['Sport', 'Comedy', 'Show', 'Familie'].includes(g))
      if (!a.performerName || a.privateEvent || start.slice(0, 10) < vandaag || (genres.length && !muziek.length)) return []
      // Hun eigen foto's hebben een adres dat na twee dagen verloopt; een beeld uit hun YouTube-video blijft
      const video = eerste(a.event?.youtubeUrl ?? '', /(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/)
      const regel = schoon(a.event?.title ?? '') || schoon(a.preview ?? '') || muziek.join(', ')
      return [{ id: `ziggo:${a.id}`, soort: 'concert' as const, titel: schoon(a.performerName), regel, zaal: this.zaal, stad: this.stad, start, status: a.showState === 'SoldOut' ? 'uit' : a.showState === 'Cancelled' ? 'weg' : 'vrij', link: a.salesUrl?.startsWith('https://') ? a.salesUrl : `${ZIGGO}/agenda/`, beeld: video ? `https://i.ytimg.com/vi/${video}/maxresdefault.jpg` : a.artistImage?.assetFileSas }]
    })
  },
}

const AFAS = 'https://www.afaslive.nl'
export const afas: Bron = {
  id: 'afas',
  zaal: 'AFAS Live',
  stad: 'Amsterdam',
  async lees(haal, vandaag, was = []) {
    const blokken = (await haal(`${AFAS}/agenda`)).split('<article id="_agenda_').slice(1)
    if (!blokken.length) throw new Error('Geen concerten gevonden, de site is misschien veranderd')
    const eerder = new Map(was.map((v) => [v.id, v]))
    const paginas = new Map<string, string | null>()
    const los = losse(haal)
    const uit: Voorstelling[] = []
    for (const b of blokken) {
      const link = eerste(b, /href="(https:\/\/www\.afaslive\.nl\/agenda\/[^"]+)"/)
      // Twee keer op één dag: dan zet AFAS Live de tijd achter de naam
      const [, titel = '', uur] = /^(.*?)(?: (\d{2}:\d{2}))?$/.exec(schoon(eerste(b, /<h4[^>]*>(.*?)<\/h4>/s))) ?? []
      const dag = datum(`${schoon(eerste(b, /class="d">(.*?)<\/span>/s))} 00:00`, vandaag)?.slice(0, 10)
      if (!link || !titel || !dag || dag < vandaag || GEEN_CONCERT.test(titel)) continue
      const id = `afas:${link.split('/').pop()}:${dag}${uur ? `T${uur}` : ''}`
      let start = uur ? `${dag}T${uur}` : eerder.get(id)?.start
      // Vaak is er maanden vooraf nog geen tijd; pas in de laatste weken is opnieuw kijken de moeite
      if (!start || (start === dag && Date.parse(dag) - Date.parse(vandaag) < 30 * 86_400_000)) {
        // De aanvangstijd staat alleen op de pagina van het concert
        if (!paginas.has(link)) paginas.set(link, await los.lees(link))
        const pagina = paginas.get(link)
        if (pagina == null) {
          const oud = eerder.get(id)
          if (oud) uit.push(oud)
          continue
        }
        start = [...pagina.matchAll(/<datetime>(.*?)<\/datetime>/gs)].map((m) => datum(schoon(m[1]), vandaag)).find((d) => d?.startsWith(dag)) ?? dag
      }
      const foto = eerste(b, /<img[^>]*src="([^"]+)"/)
      uit.push({ id, soort: 'concert', titel, regel: '', zaal: this.zaal, stad: this.stad, start, status: /st-soldout/.test(b) ? 'uit' : stand(schoon(eerste(b, /class="statusLabel[^>]*>(.*?)<\/a>/s))), link, beeld: foto && encodeURI(decodeURI(foto)) })
    }
    return los.klaar(uit)
  },
}

const EKKO = 'https://ekko.nl'
export const ekko: Bron = {
  id: 'ekko',
  zaal: 'EKKO',
  stad: 'Utrecht',
  async lees(haal, vandaag, was = []) {
    const blokken = (await haal(`${EKKO}/agenda/`)).split(`<a href="${EKKO}/event/`).slice(1)
    if (!blokken.length) throw new Error('Geen concerten gevonden, de site is misschien veranderd')
    const eerder = new Map(was.map((v) => [v.id, v]))
    const los = losse(haal)
    const uit: Voorstelling[] = []
    for (const b of blokken) {
      const naam = eerste(b, /^([^"/]+)/)
      const titel = schoon(eerste(b, /<h3[^>]*>(.*?)<\/h3>/s))
      if (!naam || !titel || eerste(b, /data-filter-value="([^"]*)"/) !== 'concert' || GEEN_CONCERT.test(titel)) continue
      const id = `ekko:${naam}`
      const status = stand(schoon(eerste(b, /<h4[^>]*>(.*?)<\/h4>/s)))
      const oud = eerder.get(id)
      // Zonder jaartal: 'do 14 jan'. Staat er een andere dag, dan is het concert verzet en lezen we opnieuw
      const dag = datum(`${eerste(schoon(b.slice(b.indexOf('>') + 1)), /\b(\d{1,2} (?:jan|feb|mrt|maart|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*)\b/i) ?? ''} 00:00`, vandaag)?.slice(0, 10)
      if (oud && (!dag || dag === oud.start.slice(0, 10) || status === 'weg')) {
        if (oud.start.slice(0, 10) >= vandaag) uit.push({ ...oud, status })
        continue
      }
      // Tijd en foto staan alleen op de pagina van het concert
      const pagina = await los.lees(`${EKKO}/event/${naam}/`)
      if (pagina == null) {
        if (oud) uit.push(oud)
        continue
      }
      const tekst = schoon(pagina.replace(/<(script|style|svg).*?<\/\1>/gs, ' '))
      const start = datum(eerste(tekst, /\bDatum (.{0,60}?Aanvang \d{1,2}:\d{2})/)?.replace(/Open \d{1,2}:\d{2}/, '') ?? '', vandaag)
      if (!start) continue
      const naast = schoon(eerste(b, /<h3[^>]*>.*?<\/h3>\s*<span[^>]*>(.*?)<\/span>/s))
      uit.push({ id, soort: 'concert', titel, regel: naast || schoon(eerste(pagina, /property="og:description" content="([^"]*)"/)), zaal: schoon(eerste(tekst, /\bLocatie (EKKO|De Helling|dB's|TivoliVredenburg)\b/)) || this.zaal, stad: this.stad, start, status, link: `${EKKO}/event/${naam}/`, beeld: eerste(pagina, /property="og:image" content="([^"]+)"/) })
    }
    return los.klaar(uit)
  },
}

const HELLING = 'https://dehelling.nl'
export const helling: Bron = {
  id: 'helling',
  zaal: 'De Helling',
  stad: 'Utrecht',
  async lees(haal, vandaag) {
    const blokken = (await haal(`${HELLING}/agenda/`)).split('class="c-event-card"').slice(1)
    if (!blokken.length) throw new Error('Geen concerten gevonden, de site is misschien veranderd')
    return blokken.flatMap((b) => {
      const d = JSON.parse(eerste(b, /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s) ?? 'null') as { name: string; url: string; image?: string; description?: string; startDate: string } | null
      if (!d) return []
      const start = d.startDate.slice(0, 16).replace(' ', 'T')
      const titel = schoon(d.name)
      if (start.slice(0, 10) < vandaag || start.slice(11) >= '23' || start.slice(11) < '06' || GEEN_CONCERT.test(titel) || FEEST.test(`${titel} ${d.description ?? ''}`)) return []
      const kaart = b.slice(0, b.indexOf('<script'))
      // Het origineel is soms 8 MB; de grootste verkleinde foto is scherp genoeg
      const klein = [...b.matchAll(/(https:\/\/[^\s",]+-\d+x\d+\.\w+) (\d+)w/g)].filter((m) => +m[2]! <= 1400).sort((x, y) => +y[2]! - +x[2]!)[0]?.[1]
      return [{ id: `helling:${d.url.replace(/\/$/, '').split('/').pop()}`, soort: 'concert' as const, titel, regel: schoon(d.description), zaal: this.zaal, stad: this.stad, start, status: stand(schoon(kaart)), link: d.url, beeld: klein ?? d.image }]
    })
  },
}

interface TicketmasterAvond {
  id: string
  name: string
  url: string
  info?: string
  images?: { url: string; width: number; ratio?: string; fallback?: boolean }[]
  dates: { start: { localDate?: string; localTime?: string; timeTBA?: boolean; noSpecificTime?: boolean; dateTBA?: boolean; dateTBD?: boolean }; status?: { code?: string } }
  classifications?: { segment?: { name?: string }; genre?: { name?: string } }[]
  _embedded?: { venues?: { name?: string }[] }
}
/** De site van TivoliVredenburg weert automatische bezoekers, dus dit komt van Ticketmaster, dat kaartjes voor hen verkoopt. Niet alles staat daar. */
export const tivoli = (sleutel: string): Bron => ({
  id: 'tivoli',
  zaal: 'TivoliVredenburg',
  stad: 'Utrecht',
  async lees(haal, vandaag) {
    const avonden: TicketmasterAvond[] = []
    // Verder dan duizend geeft Ticketmaster niet
    for (let n = 0; n < 5; n++) {
      const vraag = new URLSearchParams({ apikey: sleutel, countryCode: 'NL', city: 'Utrecht', locale: '*', size: '199', page: String(n), sort: 'date,asc' })
      const { _embedded, page } = JSON.parse(await haal(`https://app.ticketmaster.com/discovery/v2/events.json?${vraag}`)) as { _embedded?: { events?: TicketmasterAvond[] }; page?: { totalPages?: number } }
      avonden.push(...(_embedded?.events ?? []))
      if (n + 1 >= (page?.totalPages ?? 0)) break
    }
    const hier = avonden.filter((a) => a._embedded?.venues?.some((v) => /tivoli/i.test(v.name ?? '')))
    if (!hier.length) throw new Error('Geen concerten gevonden bij Ticketmaster')
    return hier.flatMap((a) => {
      const { localDate: dag, localTime, timeTBA, noSpecificTime, dateTBA, dateTBD } = a.dates.start
      const soort = a.classifications?.[0]
      const titel = schoon(a.name)
      if (!dag || dateTBA || dateTBD || dag < vandaag || (soort?.segment?.name && !/^(music|muziek|undefined)$/i.test(soort.segment.name)) || GEEN_CONCERT.test(titel) || FEEST.test(titel) || /\b(upsell|upgrade|garderobe|parkeren|parking)\b/i.test(titel)) return []
      const code = a.dates.status?.code
      const genre = soort?.genre?.name
      const fotos = (a.images ?? []).filter((f) => f.width >= 600 && f.width <= 2100).sort((x, y) => Number(!!x.fallback) - Number(!!y.fallback) || y.width - x.width)
      return [{ id: `tivoli:${a.id}`, soort: 'concert' as const, titel, regel: genre && !/^(undefined|other)$/i.test(genre) ? genre : '', zaal: this.zaal, stad: this.stad, start: localTime && !timeTBA && !noSpecificTime ? `${dag}T${localTime.slice(0, 5)}` : dag, status: code === 'canceled' || code === 'postponed' ? 'weg' : 'vrij', link: a.url, beeld: fotos[0]?.url }]
    })
  },
})
const TICKETMASTER = process.env.EXPO_PUBLIC_TICKETMASTER_KEY

/** Zonder sleutel van Ticketmaster doet TivoliVredenburg niet mee. */
export const CONCERT: Bron[] = [paradiso, melkweg, ziggo, afas, willemTwee, ekko, helling, ...(TICKETMASTER ? [tivoli(TICKETMASTER)] : [])]
export const PROGRAMMA: Bron[] = [...CABARET, ...CONCERT]
