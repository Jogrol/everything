import { beforeEach, describe, expect, it, vi } from 'vitest'

/** De speler van de telefoon, op papier. */
const toestel = vi.hoisted(() => ({ rij: [] as { id: string }[], plek: 0, speelt: false, snelheid: 1, slaap: 0, klaar: false, laatste: null as object | null, open: [] as ((s: string) => void)[] }))
vi.mock('expo-sqlite/localStorage/install', () => ({}))
vi.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { currentState: 'active', addEventListener: (_: string, oor: (s: string) => void) => (toestel.open.push(oor), { remove: () => {} }) } }))
vi.mock('expo-network', () => ({ getNetworkStateAsync: async () => ({}), getIpAddressAsync: async () => '' }))
vi.mock('expo-haptics', () => ({ impactAsync: async () => {}, notificationAsync: async () => {}, ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }))
vi.mock('expo-constants', () => ({ default: {} }))
vi.mock('../packages/shared/lib/supabase', () => ({ supabase: null }))
vi.mock('../packages/shared/lib/session', () => ({ initSession: async () => {}, session: { get: () => ({}) } }))
vi.mock('../apps/podcasts/src/ophalen', () => ({ haalOp: vi.fn(), haalWeg: vi.fn(), houdVoorraad: vi.fn(), bestandVan: () => undefined, adresVan: () => undefined }))
vi.mock('../apps/podcasts/src/sonos/lijn', () => ({ zoekGroepen: async () => [] }))
vi.hoisted(() => {
  const la = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => la.get(k) ?? null, setItem: (k: string, w: string) => void la.set(k, w), removeItem: (k: string) => void la.delete(k) })
})
const router = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn(), canGoBack: () => true, setParams: vi.fn(), dismissTo: vi.fn() }))
vi.mock('expo-router', () => ({ router }))

vi.mock('../apps/podcasts/src/afspeler', () => ({
  afspeler: {
    laatste: async () => {
      const l = { id: null, plek: 0, om: 0, gehoord: [], ...toestel.laatste }
      toestel.laatste = null
      return l
    },
    stand: async () => ({ id: toestel.rij[0]?.id ?? null, plek: toestel.plek, duur: 300, speelt: toestel.speelt, laadt: false, klaar: toestel.klaar, fout: null, slaap: toestel.slaap }),
    zet: async (items: { id: string }[], plek: number, speelt: boolean) => void Object.assign(toestel, { rij: items, plek, speelt }),
    rij: async (items: { id: string }[]) => void (toestel.rij = [...toestel.rij.slice(0, 1), ...items]),
    speel: async () => void (toestel.speelt = true),
    pauze: async () => void (toestel.speelt = false),
    ga: async (plek: number) => void (toestel.plek = plek),
    leeg: async () => void Object.assign(toestel, { rij: [], speelt: false }),
    toon: async (snelheid: number) => void (toestel.snelheid = snelheid),
    slaap: async (na: number) => void (toestel.slaap = na),
    kleuren: async () => [],
    luister: () => () => {},
  },
}))

const FEED = 'https://proef.nl/feed.xml'
const item = (n: number, titel: string, meer = '') =>
  `<item><title>${titel}</title><guid>${n}</guid><pubDate>${new Date(Date.now() - n * 3_600_000).toUTCString()}</pubDate><itunes:duration>${n * 300}</itunes:duration><enclosure url="https://proef.nl/${n}.mp3" type="audio/mpeg"/>${meer}</item>`
const net: Record<string, string> = {
  [FEED]: `<rss><channel><title>De Nachttrein</title><itunes:author>Proef</itunes:author>${item(1, 'Maaspoort', '<podcast:transcript url="https://proef.nl/1.srt" type="application/srt"/>')}${item(2, 'Coupé 9')}${item(3, 'De vrouw die nooit uitstapte')}</channel></rss>`,
  'https://proef.nl/1.srt': '1\n00:00:00,000 --> 00:00:05,000\nLuna: Welkom.\n\n2\n00:00:05,000 --> 00:00:10,000\nReiziger: Mag ik vragen wat erin zit?\n\n3\n00:01:00,000 --> 00:01:05,000\nLuna: Alleen een jas.\n',
}
vi.stubGlobal('fetch', async (url: string) => new Response(net[url] ?? '', { status: net[url] ? 200 : 404 }))

import { describeActions, runAction } from '../packages/shared/agent/define'
import { acties } from '../apps/podcasts/src/acties'
import { blad } from '../apps/podcasts/src/components/bladStand'
import { korten, luister, nu, rij, volg, zinnen } from '../apps/podcasts/src/opslag'
import { beginSpeler, ga, stand, stop, wissel } from '../apps/podcasts/src/speler'

// De antwoorden zijn voor Claude, dus zonder vaste vorm
const doe = async (naam: string, input: object = {}, late = false) => (await runAction(acties, naam, input, { late })) as { result: any; said?: string; back?: { label: string; run: () => unknown } }

beforeEach(async () => {
  await stop()
  for (const s of [volg, luister, korten]) s.set({})
  rij.set([])
  zinnen.set([])
  await doe('volg', { feed: FEED })
  router.push.mockClear()
})

describe('Claude bedient Podcasts', () => {
  it('beschrijft elke actie één keer', () => {
    const namen = describeActions(acties).map((a) => a.name)
    expect(new Set(namen).size).toBe(namen.length)
    for (const a of describeActions(acties)) expect(a.description.length).toBeGreaterThan(15)
  })
  it('volgt een podcast en zet dat terug', async () => {
    expect((await doe('podcasts')).result.podcasts).toMatchObject([{ naam: 'De Nachttrein', maker: 'Proef' }])
    const weg = await doe('volg_niet', { podcast: 'nachttrein' })
    expect(volg.get()).toEqual({})
    await weg.back!.run()
    expect(Object.values(volg.get())).toHaveLength(1)
    await expect(doe('volg', { feed: 'https://proef.nl/weg' })).rejects.toThrow('niet te bereiken')
  })
  it('speelt de nieuwste, zoekt op titel en gaat naar de speler', async () => {
    const r = await doe('speel', { podcast: 'De Nachttrein' })
    expect(r.said).toBe('speelt Maaspoort')
    expect(router.push).toHaveBeenLastCalledWith('/speler')
    expect(toestel).toMatchObject({ speelt: true, plek: 0 })
    await doe('speel', { aflevering: 'coupé', vanaf: '1:30' })
    expect(toestel.plek).toBe(90)
    expect(r.result.op.titel).toBe('Maaspoort')
    await doe('bedien', { doe: 'pauze' })
    expect(toestel.speelt).toBe(false)
  })
  it('begint niet uit zichzelf als de app dicht was', async () => {
    await expect(doe('speel', {}, true)).rejects.toThrow('De app was dicht')
    expect(toestel.rij).toEqual([])
  })
  it('spoelt, stelt in en zet het terug', async () => {
    await doe('speel', { aflevering: 'Maaspoort' })
    const r = await doe('spoel', { naar: '2:00' })
    expect(toestel.plek).toBe(120)
    await r.back!.run()
    expect(toestel.plek).toBeLessThan(5)
    await doe('instellen', { snelheid: 1.5, stop_na_aflevering: true })
    expect(toestel).toMatchObject({ snelheid: 1.5, slaap: -1 })
    await expect(doe('instellen', { snelheid: 9 })).rejects.toThrow('buiten het bereik')
    await doe('instellen', { snelheid: 1, stop_na_minuten: 0 })
  })
  it('maakt een rij op volgorde', async () => {
    const ids = (await doe('nieuw')).result.afleveringen.map((a: { id: string }) => a.id)
    await doe('speel', { aflevering: 'Maaspoort' })
    const andere = ids.filter((id: string) => id !== nu.get())
    const r = await doe('zet_rij', { ids: andere.reverse().join(', ') })
    expect(rij.get()).toEqual(andere)
    expect(toestel.rij.map((x) => x.id)).toEqual([nu.get(), ...andere])
    expect(blad().blad).toBe('rij')
    await r.back!.run()
    expect(rij.get()).toEqual([])
    await expect(doe('hierna', { aflevering: 'Maaspoort', doe: 'vooraan' })).rejects.toThrow('Die staat nu op')
  })
  it('leest en doorzoekt de tekst, en bewaart een samenvatting en een zin', async () => {
    await doe('speel', { aflevering: 'Maaspoort' })
    await doe('spoel', { naar: '0:07' })
    expect((await doe('lees_tekst', { tot_hier: true })).result.tekst).toBe('[0:00] Luna: Welkom.\n[0:05] Reiziger: Mag ik vragen wat erin zit?')
    expect((await doe('zoek_in_tekst', { woord: 'jas' })).result.plekken).toMatchObject([{ op: '1:00', zin: 'Alleen een jas.' }])
    await doe('zet_samenvatting', { zin: 'Een koffer.', punten: '1:00 Er zat een jas in.\n0:05 De vraag.' })
    expect(korten.get()[nu.get()!]).toMatchObject({ alles: { zin: 'Een koffer.', punten: [{ s: 5 }, { s: 60 }] } })
    expect((await doe('vat_samen')).result.punten).toHaveLength(2)
    await doe('bewaar_zin')
    expect(zinnen.get()).toMatchObject([{ z: 'Mag ik vragen wat erin zit?', wie: 'Reiziger' }])
    await doe('verwijder_zin', { id: zinnen.get()[0]!.id })
    expect(zinnen.get()).toEqual([])
    await expect(doe('lees_tekst', { aflevering: 'coupé' })).rejects.toThrow('levert geen tekst mee')
    await expect(doe('maak_tekst', { aflevering: 'coupé' })).rejects.toThrow()
  })
  it('zegt eerlijk dat er geen Sonos is', async () => {
    await doe('speel', { aflevering: 'Maaspoort' })
    await expect(doe('speel_op', { waar: 'keuken' })).rejects.toThrow('Geen Sonos gevonden')
  })
})

describe('bijblijven met de speler', () => {
  /** De app komt weer voor. */
  const terug = async () => {
    toestel.open.forEach((oor) => oor('active'))
    await new Promise((r) => setTimeout(r, 5))
  }
  /** Android heeft de app weggegooid: de speler is leeg, maar onthield dit. */
  const weg = (laatste: object) => Object.assign(toestel, { rij: [], speelt: false, laatste })
  const ids = async () => (await doe('nieuw')).result.afleveringen.map((a: { id: string }) => a.id) as string[]
  beforeEach(() => beginSpeler())

  it('volgt de volgende-knop van een koptelefoon', async () => {
    const [a, b, c] = await ids()
    await doe('speel', { aflevering: a })
    await doe('zet_rij', { ids: `${b},${c}` })
    Object.assign(toestel, { rij: toestel.rij.slice(1), plek: 42 })
    await terug()
    expect([nu.get(), rij.get(), stand.get().plek]).toEqual([b, [c], 42])
    expect(luister.get()[a!]?.klaar).toBeFalsy()
  })
  it('weet na een doorgelopen rij nog waar je was, ook als de app weg was', async () => {
    const [a, b] = await ids()
    await doe('speel', { aflevering: a })
    await doe('zet_rij', { ids: b })
    weg({ id: b, plek: 120, om: Date.now() + 50, gehoord: [a] })
    await terug()
    expect([nu.get(), rij.get(), luister.get()[a!]?.klaar, luister.get()[b!]?.p]).toEqual([b, [], true, 120])
  })
  it('houdt een nieuwere plek in de app', async () => {
    const [a] = await ids()
    await doe('speel', { aflevering: a })
    await ga(200)
    weg({ id: a, plek: 10, om: Date.now() - 60_000, gehoord: [] })
    await terug()
    expect(luister.get()[a!]?.p).toBe(200)
  })
  it('wacht met spelen tot bekend is waar je was', async () => {
    const [a, b] = await ids()
    await doe('speel', { aflevering: a })
    await doe('bedien', { doe: 'pauze' })
    await doe('zet_rij', { ids: b })
    weg({ id: b, plek: 90, om: Date.now() + 50, gehoord: [a] })
    toestel.open.forEach((oor) => oor('active'))
    await wissel()
    expect([nu.get(), luister.get()[a!]?.klaar]).toEqual([b, true])
  })
  it('zet iets wat is afgelopen niet opnieuw op', async () => {
    const [a] = await ids()
    await doe('speel', { aflevering: a })
    Object.assign(toestel, { klaar: true, laatste: { id: a, plek: 299, om: Date.now() + 50, gehoord: [a] } })
    await terug()
    await terug()
    toestel.klaar = false
    expect([nu.get(), luister.get()[a!]?.klaar]).toEqual([null, true])
  })
})
