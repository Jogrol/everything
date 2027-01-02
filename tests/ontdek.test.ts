import { describe, expect, it } from 'vitest'
import { kiesArtikel, leesLabel, leesplekken } from '../apps/muziek/src/muziek/artikel'
import { KLASSIEKERS } from '../apps/muziek/src/muziek/klassiekers'
import { aangevuld, isVroeger, metNieuweStukken, nodig, omEnOm, PLEK, verdeel, voegToe, waarom, weeg, type Tip, type Vak } from '../apps/muziek/src/muziek/ontdek'
import { BRONNEN, leesFeed, SAMEN, type Vermelding } from '../apps/muziek/src/muziek/recensies'

const stuk = (kop: string, soorten: string[] = [], tekst = '', link = 'https://site.nl/x') =>
  `<item>\n<title>${kop}</title><link>${link}</link><pubDate>Fri, 18 Dec 2026 10:00:00 +0000</pubDate>${soorten.map((s) => `<category><![CDATA[${s}]]></category>`).join('')}<description><![CDATA[<p>${tekst}</p>]]></description></item>`
const lees = (bron: string, ...stukken: string[]) => leesFeed(stukken.join(''), BRONNEN.find((b) => b.naam === bron)!).map((v) => [v.artiest, v.titel, !!v.terug])

describe('recensies lezen', () => {
  it('3voor12: album van de dag en van de week, geen interviews', () => {
    expect(lees('3voor12', stuk('Album van de Dag: A &amp; B - Titel', ['Album van de dag']), stuk('Naam – Groot', ['Album van de dag']), stuk('Album van de Week (51): Naam', ['Album van de dag']), stuk('Naam: ‘Ik - ben moe’', ['Interview']))).toEqual([['A & B', 'Titel', false], ['Naam', 'Groot', false], ['Naam', null, false]])
  })
  it('Stereogum: knipt op het trefwoord, en herkent jubilea', () => {
    expect(lees('Stereogum', stuk('Album Of The Week: King G &#038; The Wizard Entropy', ['Reviews', 'King G', 'King G & The Wizard']), stuk('Album Of The Week: L&#8217;Regen fata', ["L'Regen"]), stuk('Mooi Turns 20', ['Reviews', 'The Anniversary', 'Ann', 'Producer']), stuk('Ann At The O2', ['Concert Review', 'Ann']))).toEqual([['King G & The Wizard', 'Entropy', false], ["L'Regen", 'fata', false], [`Ann${SAMEN}Producer`, 'Mooi', true]])
  })
  it('Pitchfork, The Guardian, The Quietus en Bandcamp', () => {
    expect(lees('Pitchfork', stuk('Getting Killed', [], '', 'https://pitchfork.com/reviews/albums/geese-getting-killed/')))
      .toEqual([['geese', 'Getting Killed', false]])
    expect(lees('Pitchfork', stuk('Naam: Titel: deel 2'))).toEqual([['Naam', 'Titel: deel 2', false]])
    expect(lees('The Guardian', stuk('Naam: Titel review – een zin over de plaat'), stuk('Naam: Titel album review | Genre'), stuk('De beste platen van het jaar'))).toEqual([['Naam', 'Titel', false], ['Naam', 'Titel', false]])
    expect(lees('The Quietus', stuk('Naam – Titel', ['Reviews']), stuk('Titel by Naam at 50', ['Anniversary']), stuk('Naam – nieuws', ['News']))).toEqual([['Naam', 'Titel', false], ['Naam', 'Titel', true]])
    expect(lees('Bandcamp Daily', stuk('Naam, “Titel”', ['Album of the Day']), stuk('Various Artists, “Titel”', ['Album of the Day']), stuk('The Best Jazz', ['Best of 2026']))).toEqual([['Naam', 'Titel', false]])
  })
  it('Written in Music en Aquarium Drunkard: alleen albums', () => {
    const wim = 'https://writteninmusic.com/albumrecensie/x/'
    expect(lees('Written in Music', stuk('R.E.M. &#8211; Up', ['Alternative'], '', wim), stuk('R.E.M. &#8211; Up (EN)', [], '', wim), stuk('Naam - brengt iets uit', [], '', 'https://writteninmusic.com/nieuws/x/'))).toEqual([['R.E.M.', 'Up', false]])
    expect(lees('Aquarium Drunkard', stuk('Misha Panfilov Septet :: Live in Leipzig and Berlin', ['Jazz', 'Misha Panfilov']), stuk('Kali Malone :: The Aquarium Drunkard Interview', ['Kali Malone', 'The AD Interview']), stuk('Political Music :: Catching Up With Horse Lords', ['Horse Lords']), stuk('Kolumbo :: Frankie’s Christmas', ['Holiday', 'Kolumbo']), stuk('Videodrome :: Een film', ['Videodrome']))).toEqual([['Misha Panfilov Septet', 'Live in Leipzig and Berlin', false], ['Kali Malone', null, false]])
  })
  it('struikelt niet over rommel', () => {
    expect(leesFeed('<html>storing</html>', BRONNEN[0]!)).toEqual([])
    expect(leesFeed('<item><title>A - B</title><category>Album van de dag</category><link>javascript:alert(1)</link></item>', BRONNEN[0]!)).toEqual([])
  })
})

const v = (artiest: string, meer: Partial<Vermelding> = {}): Vermelding => ({ artiest, titel: 'T', bron: '3voor12', link: 'https://x', op: 0, genoemd: [], tekst: '', ...meer })
describe('wat bij je past', () => {
  it('telt sites op en zoekt je eigen artiesten in het stuk', () => {
    const [a, b, c, d] = weeg([v('A'), v('a', { bron: 'Pitchfork' }), v('B', { tekst: 'Klinkt als Radiohead in 1997.' }), v('C', { tekst: 'Over Radioheads invloed en frisse air' }), v('D', { genoemd: ['D', 'Air'] })], ['Radiohead', 'Air', 'D'])
    expect(a).toMatchObject({ punten: 2, via: null })
    expect(waarom(a!, '2026', 'besproken')).toBe('Besproken door 3voor12 en Pitchfork')
    expect(waarom(b!, '2026', 'besproken')).toBe('3voor12 noemt Radiohead, uit je likes')
    expect(c!.punten).toBe(0)
    expect(d).toMatchObject({ eigen: true, via: { naam: 'Air' } })
    expect(waarom({ ...a!, bronnen: [] }, '1971', 'vroeger')).toBe('Klassieker uit 1971')
  })
  it('verdeelt over de vakken en mengt de sites', () => {
    const alle = weeg([v('M1', { op: 9 }), v('M2', { op: 8 }), v('S1', { bron: 'Stereogum', op: 1 }), v('P', { tekst: 'Radiohead' }), v('O', { terug: true })], ['Radiohead'])
    const d = verdeel(alle)
    expect(d.besproken[0]!.artiest).toBe('P')
    expect(d.hip.map((k) => k.artiest)).toEqual(['M1', 'S1', 'M2'])
    expect(d.vroeger.map((k) => k.artiest)).toEqual(['O'])
    expect(omEnOm([])).toEqual([])
  })
})

describe('overal iets te lezen', () => {
  const antwoord = (...p: [string, string][]) => ({ query: { pages: Object.fromEntries(p.map(([title, description], i) => [i, { title, description, fullurl: `https://en.wikipedia.org/wiki/${i}` }])) } })
  it('kiest op Wikipedia alleen het artikel over het album', () => {
    expect(kiesArtikel(antwoord(['Television (band)', 'American rock band'], ['Marquee Moon', '1977 studio album by Television']), 'Marquee Moon (Remastered)', 'Television')).toBe('https://en.wikipedia.org/wiki/1')
    expect(kiesArtikel(antwoord(['Blue (Joni Mitchell album)', '1971 studio album by Joni Mitchell'], ['Blue', 'Colour']), 'Blue', 'Joni Mitchell')).toBe('https://en.wikipedia.org/wiki/0')
    expect(kiesArtikel(antwoord(['Blue', '1999 studio album by Third Eye Blind']), 'Blue', 'Joni Mitchell')).toBe(null)
    expect(kiesArtikel({ batchcomplete: '' }, 'Blue', 'Joni Mitchell')).toBe(null)
  })
  it('zoekt als er niets is, en voegt latere recensies toe', () => {
    const t = { titel: 'T', artiest: 'A', lees: [] as Tip['lees'] } as Tip
    expect(leesplekken(t).map(leesLabel)).toEqual(['Zoek een recensie'])
    const [met] = metNieuweStukken([t], weeg([v('A'), v('a', { bron: 'Pitchfork' })], []))
    expect(leesplekken(met!).map(leesLabel)).toEqual(['Lees bij 3voor12', 'Lees bij Pitchfork'])
    expect(metNieuweStukken([met!], weeg([v('A')], []))[0]).toBe(met)
  })
})

describe('de voorraad', () => {
  const tip = (id: string, vak: Vak, op: number) => ({ id, vak, op }) as Tip
  const vol = (Object.keys(PLEK) as Vak[]).flatMap((vak) => Array.from({ length: PLEK[vak] }, (_, i) => tip(`${vak}${i}`, vak, 1)))
  it('blijft twintig: nieuwe voorop, de oudste eruit', () => {
    expect(vol).toHaveLength(20)
    expect(nodig([])).toEqual(PLEK)
    expect(nodig(vol)).toEqual({ besproken: 3, hip: 2, vroeger: 2 })
    const na = voegToe(vol, [tip('n', 'hip', 2)])
    expect(na).toHaveLength(20)
    expect(na.filter((t) => t.vak === 'hip').map((t) => t.id)).toEqual(['n', 'hip0', 'hip1', 'hip2', 'hip3', 'hip4'])
    expect(voegToe(vol, [])).toEqual(vol)
  })
  it('zegt wanneer er is aangevuld', () => {
    const nu = new Date(2027, 0, 10, 8)
    expect(aangevuld(nu, +new Date(2027, 0, 9, 23), 7)).toBe('Gisteren aangevuld met 7 albums')
    expect(aangevuld(nu, +nu, 0)).toBe('Vandaag aangevuld')
    expect(isVroeger('1999', nu)).toBe(true)
    expect(isVroeger('2026', nu)).toBe(false)
  })
  it('kent genoeg klassiekers, elk een keer', () => {
    expect(KLASSIEKERS.length).toBeGreaterThan(110)
    expect(new Set(KLASSIEKERS.map((k) => k.artiest)).size).toBe(KLASSIEKERS.length)
    expect(KLASSIEKERS.every((k) => k.artiest && k.titel)).toBe(true)
  })
})
