import { expect, it, vi } from 'vitest'
import { gemist, komend, werkBij } from '../packages/shared/uit/agenda'
import { afas, carre, CONCERT, datum, ekko, helling, melkweg, paradiso, parade, schoon, tivoli, verkadefabriek, willemTwee, ziggo } from '../packages/shared/uit/bronnen'
import type { Bron, Voorstelling } from '../packages/shared/uit/types'

const blokV = (pad: string, dag: string, titel: string, stand = '') => `<a class="no_decoration" href="/agenda/${pad}">
 <div class="article-wrapper Cabaret"><img src="https://x/${pad}.jpg" /><span class="date">${dag}</span><h3 class="article-title notranslate">${titel}</h3>
 <div class="description"><p>Regel &amp; meer</p></div><div class="ticket-status"><span>${stand}</span></div></div></a>`
const blokP = (pad: string, genre: string, knop: string) => `<div class="OverviewListItem flex"><img src="https://x/a.png?guid=1&amp;width=400&amp;height=400" style="object-position:49% 69%;"><a href="/nl/programma/${pad}" class="no-underline covering-link" data-v><!--[-->Karin Bloemen<!--]--></a>
 <li class="tag" data-v>${genre}</li><span class="date" data-v>vr 2 april 2027</span><span class="date" data-v> | </span><span class="date" data-v>20:30 uur</span><p class="mb-sm order-2 mb-0" data-v>Souvenirs</p><a class="btn btn-primary" aria-label="${knop}"></a></div>`
const site = (paginas: Record<string, string>) => vi.fn(async (url: string) => paginas[url] ?? '<html></html>')

it('leest datums, ook over de jaarwisseling en zonder jaartal', () => {
  expect(datum('vr 28 mei - 20:30', '2027-01-01')).toBe('2027-05-28T20:30')
  expect(datum('za 6 mrt. - 9:15', '2027-01-01')).toBe('2027-03-06T09:15')
  expect(datum('di 9 maart 2027 | 20:00 uur', '2027-01-01')).toBe('2027-03-09T20:00')
  expect(datum('zo 3 jan. - 14:00', '2027-11-20')).toBe('2028-01-03T14:00')
  expect(datum('binnenkort', '2027-01-01')).toBeNull()
  expect(schoon('<b>Carr&eacute;</b> &amp; Dolle Mina&#39;s')).toBe("Carré & Dolle Mina's")
})

it('leest de Verkadefabriek tot de laatste pagina, zonder dubbele', async () => {
  const een = blokV('a-1', 'do 7 jan. - 20:15', 'Jan') + blokV('b-2', 'za 29 mei - 20:30', 'Andries', 'Uitverkocht') + blokV('b-2', 'vr 28 mei - 20:30', 'Andries')
  const haal = site({ 'https://www.verkadefabriek.nl/agenda?genre=cabaret&page=1': een, 'https://www.verkadefabriek.nl/agenda?genre=cabaret&page=2': een })
  const lijst = await verkadefabriek.lees(haal, '2027-01-01')
  expect(lijst.map((v) => [v.titel, v.start, v.status])).toEqual([['Jan', '2027-01-07T20:15', 'vrij'], ['Andries', '2027-05-29T20:30', 'uit'], ['Andries', '2027-05-28T20:30', 'vrij']])
  expect(new Set(lijst.map((v) => v.id)).size).toBe(3)
  expect(lijst[0]).toMatchObject({ regel: 'Regel & meer', link: 'https://www.verkadefabriek.nl/agenda/a-1', beeld: 'https://x/a-1.jpg' })
  expect(haal).toHaveBeenCalledTimes(2)
})

it('neemt uit Theater aan de Parade alleen cabaret mee', async () => {
  const haal = site({ 'https://www.theateraandeparade.nl/nl/programma?page=1': blokP('karin', 'Cabaret', 'Laatste kaarten') + blokP('opera', 'Opera', 'Bestel tickets') })
  expect(await parade.lees(haal, '2027-01-01')).toEqual([expect.objectContaining({ titel: 'Karin Bloemen', regel: 'Souvenirs', start: '2027-04-02T20:30', status: 'bijna', beeld: 'https://x/a.png?guid=1&width=1400&height=1400', midden: '49% 69%', link: 'https://www.theateraandeparade.nl/nl/programma/karin' })])
})

it('leest Carré, ook als één pagina stuk is', async () => {
  const pagina = (genre: string) => JSON.stringify({ nodes: { k: { data: { crop_width: 9, crop_height: 9, crop_x: 1, crop_y: 2 }, relations: { crop_of: 'foto' } } }, node: { relations: { image_thumb: 'k' }, production_id: '9', data: { title: 'Kasper' }, filters: { genres: [genre] } }, productions: { 9: { events: [{ id: '1', start_date: '2026-05-26T20:00:00+02:00' }, { id: '2', start_date: '2027-05-26T20:00:00+02:00', sales_status: 'on_sale', data: { ticketsFree: 16, ticketsTotal: 1600 } }] } } })
  const u = 'https://carre.nl/'
  const haal = site({ [u + 'sitemap.xml']: ['a', 'b', 'stuk'].map((n) => `<loc>${u}voorstelling/${n}</loc>`).join(''), [u + 'api/render/voorstelling/a']: pagina('cabaret'), [u + 'api/render/voorstelling/b']: pagina('musical') })
  expect((await carre.lees(haal, '2027-01-01')).map((v) => [v.id, v.start, v.status, v.beeld])).toEqual([['carre:2', '2027-05-26T20:00', 'bijna', 'https://static.carre.nl/foto.jpg?crop=9,9,1,2&width=1000']])
})

it('meldt een veranderde site in plaats van een lege agenda', async () => {
  for (const b of [verkadefabriek, parade, carre, ...CONCERT.filter((b) => b !== ziggo)]) await expect(b.lees(site({}), '2027-01-01')).rejects.toThrow('veranderd')
})

it('kijkt één keer per dag en houdt de vorige lijst als een theater niet meewerkt', async () => {
  const v = (id: string, start: string, status: Voorstelling['status'] = 'vrij'): Voorstelling => ({ id, soort: 'cabaret', titel: id, regel: '', zaal: 'Z', stad: 'S', start, status, link: '' })
  const lees = vi.fn(async () => [v('b', '2027-01-09T20:00'), v('a', '2027-01-02T20:00'), v('oud', '2026-12-31T20:00'), v('weg', '2027-01-03T20:00', 'weg')])
  const bron: Bron = { id: 'z', zaal: 'Z', stad: 'S', lees }
  const nu = new Date('2027-01-01T08:00:00Z')
  const een = await werkBij([bron], {}, site({}), nu)
  expect(komend(een, nu).map((x) => x.id)).toEqual(['a', 'b'])
  await werkBij([bron], een, site({}), new Date('2027-01-01T20:00:00Z'))
  expect(lees).toHaveBeenCalledTimes(1)
  lees.mockRejectedValueOnce(new Error('stuk'))
  const twee = await werkBij([bron], een, site({}), new Date('2027-01-02T08:00:00Z'))
  expect(twee.z).toMatchObject({ fout: 'stuk', gelezen: een.z.gelezen, lijst: een.z.lijst })
  await werkBij([bron], twee, site({}), new Date('2027-01-02T08:01:00Z'))
  expect(lees).toHaveBeenCalledTimes(3)
})

it('leest concerten van Paradiso, in Nederlandse tijd en zonder feesten', async () => {
  const foto = 'https://assets.paradiso.nl/images/transforms/event/_50x50_crop_center-center_none/a-–-b.jpg'
  const rij = (pad: string, titel: string, begin: string, rest: string) => `{"uri":"programma/${pad}","title":${JSON.stringify(titel)},"startDateTime":"${begin}",${rest},"image":[{"mobile":"${foto}"}]}`
  const data = [rij('pond/1', 'Pond', '2027-06-06T18:30:00+00:00', '"eventType":[{"title":"Concert"}]'), rij('disco/2', 'We Love 00s', '2027-01-16T23:30:00+01:00', '"soldOut":"no"'), rij('talk/3', 'De avond', '2027-01-18T18:30:00+00:00', '"eventType":[{"title":"Talk"}]'), rij('jett/4', 'Jett "J" Rebel', '2027-01-07T19:30:00+01:00', '"subtitle":"Rock","soldOut":"yes","location":{"id":"1","title":"Tolhuistuin"}')].join(',')
  const html = [data.slice(0, 90), data.slice(90)].map((d) => `<script>self.__next_f.push([1,${JSON.stringify(d)}])</script>`).join('')
  const lijst = await paradiso.lees(site({ 'https://www.paradiso.nl/': html }), '2027-01-02')
  expect(lijst.map((v) => [v.id, v.titel, v.start, v.status, v.zaal])).toEqual([['paradiso:1', 'Pond', '2027-06-06T20:30', 'vrij', 'Paradiso'], ['paradiso:4', 'Jett "J" Rebel', '2027-01-07T19:30', 'uit', 'Tolhuistuin']])
  expect(lijst[0]).toMatchObject({ soort: 'concert', link: 'https://www.paradiso.nl/programma/pond/1', beeld: 'https://assets.paradiso.nl/images/transforms/event/_1392x1740_crop_center-center_none/a-%E2%80%93-b.jpg' })
})

it('leest concerten van Willem Twee, zonder quizzen', async () => {
  const blok = (pad: string, titel: string, knop: string, plek = 'Poppodium') => `<div class="article-wrapper col"><a href="/alle-activiteiten/${pad}"><img class="b" src="https://x/${pad}.jpg" /><span class="tag">${plek}</span><span class="btn btn-primary">${knop}</span><h4 class="article-title">${titel}</h4><h6 class="article-subtitle">Afscheid</h6><span class="article-date">vr 8 jan. - 20:30</span><span class="article-genre">\nPop\n</span></a></div>`
  const lijst = await willemTwee.lees(site({ 'https://www.willem-twee.nl/alle-activiteiten?page=1': blok('gruppo', 'Gruppo Sportivo', 'Uitverkocht') + blok('quiz', 'Bossche Popquiz', 'Tickets') + blok('rouse', 'Josh Rouse', 'Bestel tickets', 'Toonzaal') }), '2027-01-02')
  expect(lijst.map((v) => [v.titel, v.zaal, v.start, v.status, v.beeld])).toEqual([['Gruppo Sportivo', 'Willem Twee', '2027-01-08T20:30', 'uit', 'https://x/gruppo.jpg'], ['Josh Rouse', 'De Toonzaal', '2027-01-08T20:30', 'vrij', 'https://x/rouse.jpg']])
})

it('houdt bij een site die maar een deel toont wat eerder gelezen is', async () => {
  const v = (id: string, start: string): Voorstelling => ({ id, soort: 'concert', titel: id, regel: '', zaal: 'Z', stad: 'S', start, status: 'vrij', link: '' })
  const lees = vi.fn(async () => [v('a', '2027-01-02T20:00'), v('later', '2027-06-01T20:00')])
  const bron: Bron = { id: 'z', zaal: 'Z', stad: 'S', vultAan: true, lees }
  const een = await werkBij([bron], {}, site({}), new Date('2027-01-01T08:00:00Z'))
  lees.mockResolvedValueOnce([v('nieuw', '2027-01-05T20:00')])
  const twee = await werkBij([bron], een, site({}), new Date('2027-01-03T08:00:00Z'))
  expect(twee.z!.lijst.map((x) => x.id)).toEqual(['nieuw', 'later'])
})

it('leest de Melkweg en de Ziggo Dome, zonder clubnachten en met Nederlandse tijd', async () => {
  const m = (id: string, name: string, extra: object) => ({ id, attributes: { name, profile: 'Concert', startDate: '2027-07-09T18:00:00.000000Z', tags: ['Pop'], url: `/nl/agenda/${id}`, media: { featuredImage: [{ filename: 'https://assets.melkweg.nl/eventpages/x/a b.png' }] }, ...extra } })
  const data = { props: { pageProps: { pageData: { attributes: { content: [{ attributes: { initialEvents: [m('1', 'Loïs Lane', {}), m('2', 'Hitjes', { profile: 'Clubnacht' }), m('3', 'DJ', { tags: ['Clubnacht'] }), m('4', 'Weg', { isCancelled: true })] } }] } } } } }
  const mw = await melkweg.lees(site({ 'https://www.melkweg.nl/nl/agenda/': `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>` }), '2027-01-02')
  expect(mw.map((v) => [v.titel, v.start, v.status])).toEqual([['Loïs Lane', '2027-07-09T20:00', 'vrij'], ['Weg', '2027-07-09T20:00', 'weg']])
  expect(mw[0]!.beeld).toBe('https://assets.melkweg.nl/scaled/width:1000_height:/eventpages/x/a%20b.png')
  const z = (id: string, extra: object) => ({ id, showDate: '2027-01-16 19:00:00', performerName: id, genres: '[{"name":"Pop"}]', event: { title: 'Tour', youtubeUrl: 'https://www.youtube.com/watch?v=PGj1nF2SMI8&list=R' }, showState: 'SoldOut', salesUrl: 'https://kaart', ...extra })
  const bladen = { 'https://www.ziggodome.nl/api/agenda/aankomend/?limit=50&offset=0': JSON.stringify({ data: [z('Thieves', {}), z('Darts', { genres: '[{"name":"Sport"}]' })], pagination: { hasMore: true } }), 'https://www.ziggodome.nl/api/agenda/aankomend/?limit=50&offset=50': JSON.stringify({ data: [z('UB40', { showState: 'OnSale', showTimeUnknown: 1 })], pagination: { hasMore: false } }) }
  const zd = await ziggo.lees(site(bladen), '2027-01-02')
  expect(zd.map((v) => [v.titel, v.start, v.status])).toEqual([['Thieves', '2027-01-16T20:00', 'uit'], ['UB40', '2027-01-16', 'vrij']])
  expect(zd[0]).toMatchObject({ link: 'https://kaart', beeld: 'https://i.ytimg.com/vi/PGj1nF2SMI8/maxresdefault.jpg' })
})

it('leest van AFAS Live en EKKO elke losse pagina maar één keer', async () => {
  const a = (pad: string, naam: string) => `<article id="_agenda_1" class="st-none"><a href="https://www.afaslive.nl/agenda/${pad}"><img src="https://x/${pad}.jpg" /></a><h4>${naam}</h4><span class="d">zaterdag 8 mei 2027</span></article>`
  const haal = site({
    'https://www.afaslive.nl/agenda': a('famke', 'Famke') + a('mega', 'Megadeth') + a('brave', 'B-Brave 15:00') + a('brave', 'B-Brave 20:00'),
    'https://www.afaslive.nl/agenda/famke': '<datetime>vrijdag 7 mei 2027<span> - </span><time>19:00</time></datetime><datetime>zaterdag 8 mei 2027<span> - </span><time>20:30</time></datetime>',
    'https://www.afaslive.nl/agenda/mega': '<datetime>zaterdag 8 mei 2027</datetime>',
    'https://ekko.nl/agenda/': '<a href="https://ekko.nl/event/alice/" data-filter-value="concert"><h3>Alice</h3><span>+ AIDAN</span><h4>Uitverkocht</h4></a><a href="https://ekko.nl/event/bus/" data-filter-value="club"><h3>Bus</h3></a>',
    'https://ekko.nl/event/alice/': '<meta property="og:image" content="https://x/alice.jpg" /><dt>Datum</dt><dd>vr 15 jan</dd><dt>Open</dt><dd>19:30</dd><dt>Aanvang</dt><dd>20:00</dd><dt>Locatie</dt><dd>EKKO</dd>',
  })
  const live = await afas.lees(haal, '2027-01-02')
  expect(live.map((v) => [v.titel, v.start])).toEqual([['Famke', '2027-05-08T20:30'], ['Megadeth', '2027-05-08'], ['B-Brave', '2027-05-08T15:00'], ['B-Brave', '2027-05-08T20:00']])
  const e = await ekko.lees(haal, '2027-01-02')
  expect(e).toEqual([expect.objectContaining({ titel: 'Alice', regel: '+ AIDAN', start: '2027-01-15T20:00', status: 'uit', beeld: 'https://x/alice.jpg', zaal: 'EKKO' })])
  haal.mockClear()
  expect(await afas.lees(haal, '2027-01-02', live)).toEqual(live)
  expect(await ekko.lees(haal, '2027-01-02', e)).toEqual(e)
  expect(haal).toHaveBeenCalledTimes(2)
})

it('leest De Helling, zonder clubnachten', async () => {
  const k = (naam: string, tijd: string, tekst: string, label = '') => `<div class="c-event-card" id="x"><img data-srcset="https://x/a-680x400.jpg 680w, https://x/a-1360x800.jpg 1360w, https://x/a-1536x904.jpg 1536w, https://x/a.jpg 4000w" /><li>${label}</li><script type="application/ld+json" aria-hidden="true">${JSON.stringify({ name: naam, url: `https://dehelling.nl/agenda/${naam}/`, image: 'https://x/a-680x400.jpg', description: tekst, startDate: `2027-01-16 ${tijd}:00` })}</script></div>`
  const lijst = await helling.lees(site({ 'https://dehelling.nl/agenda/': k('Kift', '20:15', 'Band', 'Uitverkocht') + k('Laat', '23:00', 'Dans') + k('Helder', '21:00', 'Dé sober-clubnacht') }), '2027-01-02')
  expect(lijst.map((v) => [v.titel, v.start, v.status, v.beeld])).toEqual([['Kift', '2027-01-16T20:15', 'uit', 'https://x/a-1360x800.jpg']])
})

it('een zaal die niet lukte is te zien, zodat een lege lijst niet "er speelt niets" heet', async () => {
  const bron = (id: string, stad: string, stuk: boolean) => ({ id, zaal: id, stad, lees: async () => (stuk ? Promise.reject(new Error('weg')) : []) })
  const bronnen = [bron('a', 'Utrecht', true), bron('b', 'Utrecht', false), bron('c', 'Amsterdam', true)]
  const na = await werkBij(bronnen, {}, async () => '')
  expect(gemist(bronnen, na, 'Utrecht')).toEqual(['a'])
})

it('bewaart een hapering op een losse pagina niet als gelukt', async () => {
  const a = '<article id="_agenda_1"><a href="https://www.afaslive.nl/agenda/famke"></a><h4>Famke</h4><span class="d">zaterdag 8 mei 2027</span></article>'
  const e = (dag: string) => `<a href="https://ekko.nl/event/alice/" data-filter-value="concert"><span>vr</span><span>${dag}</span><h3>Alice</h3></a>`
  const lijsten = { 'https://www.afaslive.nl/agenda': a, 'https://ekko.nl/agenda/': e('15 jan') }
  const paginas = { 'https://www.afaslive.nl/agenda/famke': '<datetime>zaterdag 8 mei 2027<time>20:30</time></datetime>', 'https://ekko.nl/event/alice/': 'Datum vr 15 jan Open 19:30 Aanvang 20:00' }
  const stuk = async (url: string) => (url in lijsten ? lijsten[url as keyof typeof lijsten] : Promise.reject(new Error('weg')))
  const een = await werkBij([afas, ekko], {}, stuk, new Date('2027-01-02T08:00:00Z'))
  expect([een.afas!.fout, een.ekko!.fout]).toEqual(['Niet elke pagina was te lezen', 'Niet elke pagina was te lezen'])
  const twee = await werkBij([afas, ekko], een, site({ ...lijsten, ...paginas }), new Date('2027-01-02T08:01:00Z'))
  expect([twee.afas!.lijst[0]!.start, twee.ekko!.lijst[0]!.start, twee.afas!.fout]).toEqual(['2027-05-08T20:30', '2027-01-15T20:00', undefined])
  // Verzet naar een andere dag: dezelfde pagina wordt opnieuw gelezen
  const drie = await ekko.lees(site({ 'https://ekko.nl/agenda/': e('20 mrt'), 'https://ekko.nl/event/alice/': 'Datum za 20 mrt Open 19:30 Aanvang 20:30' }), '2027-01-03', twee.ekko!.lijst)
  expect(drie.map((v) => v.start)).toEqual(['2027-03-20T20:30'])
})

it('leest TivoliVredenburg via Ticketmaster', async () => {
  const t = (id: string, zaal: string, start: object, extra = {}) => ({ id, name: id, url: `https://kaart/${id}`, images: [{ url: 'klein', width: 300 }, { url: 'goed', width: 1024 }, { url: 'vast', width: 2048, fallback: true }], dates: { start, status: { code: 'onsale' } }, classifications: [{ segment: { name: 'Music' }, genre: { name: 'Rock' } }], _embedded: { venues: [{ name: zaal }] }, ...extra })
  const bladen = [
    [t('Happy Mondays', 'TivoliVredenburg - Ronda', { localDate: '2027-01-27', localTime: '20:00:00' }), t('Elders', 'De Helling', { localDate: '2027-01-27' }), t('Cabaret', 'TivoliVredenburg', { localDate: '2027-01-27' }, { classifications: [{ segment: { name: 'Arts & Theatre' } }] })],
    [t('Later', 'TivoliVredenburg', { localDate: '2027-03-01', localTime: '00:00:00', timeTBA: true }), t('Weg', 'TivoliVredenburg', { localDate: '2027-03-02' }, { dates: { start: { localDate: '2027-03-02' }, status: { code: 'canceled' } } })],
  ]
  const haal = vi.fn(async (url: string) => JSON.stringify({ _embedded: { events: bladen[Number(new URL(url).searchParams.get('page'))] }, page: { totalPages: 2 } }))
  const lijst = await tivoli('proef').lees(haal, '2027-01-02')
  expect(lijst.map((v) => [v.titel, v.start, v.status, v.beeld, v.regel])).toEqual([
    ['Happy Mondays', '2027-01-27T20:00', 'vrij', 'goed', 'Rock'],
    ['Later', '2027-03-01', 'vrij', 'goed', 'Rock'],
    ['Weg', '2027-03-02', 'weg', 'goed', 'Rock'],
  ])
  expect(haal).toHaveBeenCalledTimes(2)
})
