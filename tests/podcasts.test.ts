import { describe, expect, it } from 'vitest'
import { leesFeed, leesHoofdstukken, plat, seconden } from '../apps/podcasts/src/feed/lees'
import { gokVerschil, leesTekst, zinOp } from '../apps/podcasts/src/feed/tekst'
import { dag, isNieuw, klok, minuten } from '../apps/podcasts/src/model'

const item = (n: number, meer = '') => `<item><title><![CDATA[Nummer ${n} & meer]]></title><guid isPermaLink="false">g${n}</guid><pubDate>Mon, ${String(n).padStart(2, '0')} Dec 2026 16:31:51 +0000</pubDate>
<itunes:duration>1:02:0${n}</itunes:duration><description>&lt;p&gt;Over &amp;amp; weer&lt;/p&gt;</description><enclosure url="https://x.nl/${n}.mp3?a=1&amp;b=2" length="1" type="audio/mpeg" />${meer}</item>`
const feed = (items: string) => `<?xml version="1.0"?><rss><channel><title>Mijn &amp; jouw</title><itunes:author>Ik</itunes:author><itunes:image href="https://x.nl/h.jpg"/><description>Hoi</description>${items}</channel></rss>`

describe('feed', () => {
  it('leest podcast en afleveringen, nieuwste eerst', () => {
    const { podcast, afleveringen: a } = leesFeed(feed(item(1) + item(3) + item(2) + item(3)), 'https://x.nl/f', 'p')
    expect(podcast).toMatchObject({ naam: 'Mijn & jouw', maker: 'Ik', hoes: 'https://x.nl/h.jpg', over: 'Hoi' })
    expect(a.map((x) => x.titel)).toEqual(['Nummer 3 & meer', 'Nummer 2 & meer', 'Nummer 1 & meer'])
    expect(a[0]).toMatchObject({ duur: 3723, url: 'https://x.nl/3.mp3?a=1&b=2', over: 'Over & weer', pod: 'p' })
  })
  it('kiest de tekst met tijden en vindt hoofdstukken', () => {
    const t = (soort: string) => `<podcast:transcript url="https://x.nl/t?f=${soort.slice(-3)}" type="${soort}" />`
    const { afleveringen: [a] } = leesFeed(feed(item(1, t('text/html') + t('text/vtt') + t('application/srt') + '<podcast:chapters url="https://x.nl/c.json" type="application/json+chapters"/>')), 'f')
    expect(a!.tekst).toEqual({ url: 'https://x.nl/t?f=srt', soort: 'application/srt' })
    expect(a!.hfd).toBe('https://x.nl/c.json')
    const b = leesFeed(feed(item(1, '<psc:chapters><psc:chapter start="00:00:00.000" title="Begin"/><psc:chapter start="00:01:30.500" title="Eind"/></psc:chapters>')), 'f').afleveringen[0]!
    expect(b.hfd).toEqual([{ s: 0, naam: 'Begin' }, { s: 90, naam: 'Eind' }])
    expect(b.tekst).toBeUndefined()
  })
  it('weigert een gewone webpagina en slaat video over', () => {
    expect(() => leesFeed('<html><title>x</title></html>', 'f')).toThrow()
    expect(leesFeed(feed(item(1).replace('audio/mpeg', 'video/mp4').replace('.mp3', '.mp4')), 'f').afleveringen).toEqual([])
  })
  it('rekent tijden en maakt omschrijvingen plat', () => {
    expect([seconden('62:03'), seconden('3723'), seconden(''), seconden('x')]).toEqual([3723, 3723, 0, 0])
    expect(plat('<p>Een</p><p>Twee</p><p>See <a href="x">omnystudio.com/listener</a> for privacy information.</p>')).toBe('Een\nTwee')
  })
  it('leest hoofdstukken van een eigen adres', () => {
    expect(leesHoofdstukken('{"chapters":[{"startTime":60.4,"title":"B"},{"startTime":0,"title":"A"},{"startTime":9,"toc":false,"title":"x"}]}')).toEqual([{ s: 0, naam: 'A' }, { s: 60, naam: 'B' }])
  })
})

describe('tekst', () => {
  const srt = `1\r\n00:00:05,920 --> 00:00:08,000\r\nSpeaker 1: Dit is een BNR-podcast.\r\n\r\n2\n00:00:08,440 --> 00:00:09,000\nSpeaker 2: MUZIEK\n\n3\n00:00:24,000 --> 00:00:28,000\nSpeaker 1: Je luistert naar een podcast. En die gaat\n\n4\n00:00:28,000 --> 00:00:30,000\nSpeaker 1: over dr. Jansen.\n`
  it('maakt zinnen van losse regels, met de goede tijd en stem', () => {
    const t = leesTekst(srt)
    expect(t.map((r) => r.z)).toEqual(['Dit is een BNR-podcast.', 'Je luistert naar een podcast.', 'En die gaat over dr. Jansen.'])
    expect(t[0]).toMatchObject({ s: 5.9, wie: 'Stem 1' })
    expect(t[2]!.s).toBeGreaterThan(26)
    expect(t[2]!.s).toBeLessThan(28)
  })
  it('leest VTT en JSON', () => {
    expect(leesTekst('WEBVTT\n\n00:01.000 --> 00:02.000\n<v Luna>Mag ik vragen wat erin zit?')).toEqual([{ s: 1, wie: 'Luna', z: 'Mag ik vragen wat erin zit?' }])
    expect(leesTekst('{"segments":[{"speaker":"Teun","startTime":3,"endTime":5,"body":"Dat weet niemand."}]}')).toEqual([{ s: 3, wie: 'Teun', z: 'Dat weet niemand.' }])
    expect(() => leesTekst('<html>')).toThrow()
  })
  it('vindt de zin die nu klinkt', () => {
    const t = leesTekst(srt)
    expect([0, 6, 23, 24, 29, 999].map((p) => zinOp(t, p))).toEqual([0, 0, 0, 1, 2, 2])
  })
  it('gokt reclame vooraf alleen bij een klein verschil', () => {
    expect([gokVerschil(1800, 1831), gokVerschil(1800, 1801), gokVerschil(1800, 2400), gokVerschil(0, 1800)]).toEqual([31, 0, 0, 0])
  })
})

describe('tijd', () => {
  const nu = new Date(2027, 0, 7, 12).getTime()
  it('schrijft tijden zoals je ze zegt', () => {
    expect([klok(65), klok(3725), minuten(20), minuten(3600), minuten(5400)]).toEqual(['1:05', '1:02:05', '1 min', '1 uur', '1 uur 30'])
    expect([dag(nu, nu), dag(nu - 86400e3, nu), dag(nu - 3 * 86400e3, nu), dag(nu - 20 * 86400e3, nu)]).toEqual(['vandaag', 'gisteren', 'maandag', '18 december 2026'])
  })
  it('kiest wat nieuw is', () => {
    const a = (d: number) => ({ om: nu - d * 86400e3 }) as never
    expect([isNieuw(a(90), 0, nu, false, nu), isNieuw(a(5), 1, nu, false, nu), isNieuw(a(9), 2, nu, false, nu), isNieuw(a(90), 9, nu, true, nu)]).toEqual([true, true, false, true])
  })
})
