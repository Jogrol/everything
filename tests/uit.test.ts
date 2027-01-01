import { expect, it, vi } from 'vitest'
import { komend, werkBij } from '../packages/shared/uit/agenda'
import { carre, datum, parade, schoon, verkadefabriek } from '../packages/shared/uit/bronnen'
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
  for (const b of [verkadefabriek, parade, carre]) await expect(b.lees(site({}), '2027-01-01')).rejects.toThrow('veranderd')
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
