import { expect, it } from 'vitest'
import { cabaretKaarten, dagNaam, inDeStad, kaartjes, moment, rijVan, scenes, schuifIn, titelVan, trailerKaart, type TrailerKaart } from '../apps/doek/src/kaarten'
import type { Voorstelling } from '../packages/shared/uit/types'

const avond = (titel: string, start: string, extra: Partial<Voorstelling> = {}): Voorstelling => ({ id: titel + start, soort: 'cabaret', titel, regel: '', zaal: 'Zaal', stad: 'Den Bosch', start, status: 'vrij', link: `https://x/${titel}`, ...extra })
const film = (id: string) => trailerKaart({ id, titel: id, kanaal: 'K', dag: '2026-12-23', beeld: '' })
const ids = (k: readonly { titel: string }[]) => k.map((x) => x.titel).join('')

it('maakt één kaart per voorstelling', () => {
  const k = cabaretKaarten([avond('A', '2027-01-20T20:00'), avond('B', '2027-01-21T20:00'), avond('A', '2027-01-22T20:00', { status: 'uit' })])
  expect(k.map((x) => [x.titel, x.avonden.length])).toEqual([['A', 2], ['B', 1]])
  expect([kaartjes(k[0]!.avonden), kaartjes(k[0]!.avonden.slice(1))]).toEqual(['Kaartjes', 'Uitverkocht'])
})

it('schrijft titels rustig', () => {
  expect(['Jeroen Leenders - Jeroen Leenders Experience', 'Bob Koomen - Peer', 'Souvenirs'].map(titelVan)).toEqual(['Jeroen Leenders Experience', 'Bob Koomen: Peer', 'Souvenirs'])
})

it('mengt en laat zien wat je nog niet zag', () => {
  const cabaret = cabaretKaarten([avond('A', '2027-01-20T20:00'), avond('B', '2027-01-21T20:00')])
  const bron = { cabaret, trailers: [film('1'), film('2'), film('3')], gezien: ['t:1', `c:https://x/A`] }
  expect(ids(rijVan('voorjou', bron))).toBe('2B3A1')
  expect(ids(rijVan('cabaret', bron))).toBe('AB')
  expect(ids(schuifIn([film('1'), film('9')] as TrailerKaart[], 0, bron.trailers))).toBe('123')
})

it('noemt dagen zoals je ze zegt', () => {
  const nu = '2027-01-01'
  expect(['2027-01-01T20:00', '2027-01-01T14:00', '2027-01-02T20:00', '2027-03-06T20:00', '2028-02-01T20:00'].map((d) => dagNaam(d, nu))).toEqual(['vanavond', 'vandaag', 'morgen', 'za 6 mrt', 'di 1 feb 2028'])
  expect(inDeStad(cabaretKaarten([avond('A', '2027-01-07T20:00'), avond('B', '2027-01-08T20:00')]), 'Den Bosch', 'week', nu)).toHaveLength(1)
})

it('rekent met Nederlandse tijd, ook in de zomer', () => {
  expect(moment('2027-01-20T20:15').toISOString()).toBe('2027-01-20T19:15:00.000Z')
  expect(moment('2027-07-20T20:15').toISOString()).toBe('2027-07-20T18:15:00.000Z')
})

it('geeft drie beelden uit de film, zonder het grote plaatje met de titel', () => {
  expect(scenes('abc')).toEqual([2, 1, 3].map((n) => `https://i.ytimg.com/vi/abc/maxres${n}.jpg`))
})
