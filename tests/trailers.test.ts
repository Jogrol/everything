import { expect, it } from 'vitest'
import { filmnaam, haalTrailers, leesFeed } from '../packages/shared/uit/trailers'

const video = (id: string, titel: string, dag = '2026-12-23') => `<entry><yt:videoId>${id.padEnd(11, '_')}</yt:videoId><published>${dag}T10:00:00+00:00</published><media:title>${titel}</media:title></entry>`

it('haalt de filmnaam uit een videotitel', () => {
  for (const [ruw, naam] of [
    ['ANYTHING BUT GHOSTS | Officiële Trailer (Universal Pictures) - HD', 'Anything But Ghosts'],
    ['RIVER - Nieuwe Trailer (Universal Pictures) - HD', 'River'],
    ['The Exorcist: Martyrs Trailer #2 (2027)', 'The Exorcist: Martyrs'],
    ['THE BEEKEEPER 2 Official “The Beekeeper Is Still Alive” New Teaser Trailer (2027) Jason Statham', 'The Beekeeper 2'],
    ['The Angry Birds Movie 3 - officiële trailer [Nederlands ondertiteld]', 'The Angry Birds Movie 3'],
    ['The Pitt seizoen 3 | Trailer | HBO Max', 'The Pitt seizoen 3'],
    ['BLUE EYE SAMURAI Season 2 Official Trailer 2 (2027) Netflix', 'Blue Eye Samurai seizoen 2'],
  ]) expect(filmnaam(ruw)).toBe(naam)
})

it('houdt alleen echte trailers', () => {
  const xml = ['Fjord - Officiële NL trailer', 'New Trailers This Week | Week 52', "Werwulf | Featurette 'A Look Inside'", 'Niet Alleen | Officiële Trailer [Nederlands Gesproken]'].map((t, i) => video(String(i), t)).join('')
  expect(leesFeed(xml, 'X').map((t) => t.titel)).toEqual(['Fjord'])
})

it('elke film één keer, oude blijven, en een kanaal dat uitvalt stoort niet', async () => {
  const oud = leesFeed(video('oud', 'Ink Official Trailer', '2026-11-01') + video('zelf', 'Zelda Trailer', '2026-11-02'), 'K')
  const haal = async (url: string) => {
    if (url.endsWith('=b')) throw new Error('weg')
    return video('a', 'ZELDA | Officiële Trailer')
  }
  const r = await haalTrailers(haal, oud, [['a', 'A'], ['b', 'B'], ['c', 'C']])
  expect(r.lijst.map((t) => `${t.titel} ${t.kanaal}`)).toEqual(['Zelda A', 'Ink K'])
  expect(r.mislukt).toEqual(['B'])
})
