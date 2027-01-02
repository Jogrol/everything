import { readFileSync } from 'node:fs'
import { zipSync } from 'fflate'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const H = vi.hoisted(() => {
  const opslag = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (k: string) => opslag.get(k) ?? null,
    setItem: (k: string, v: string) => void opslag.set(k, v),
    removeItem: (k: string) => void opslag.delete(k),
    key: (i: number) => [...opslag.keys()][i] ?? null,
    get length() {
      return opslag.size
    },
    clear: () => opslag.clear(),
  }
  return { opslag, kluis: new Map<string, string>(), logboek: [] as string[], stuur: undefined as unknown as (a: string, o: RequestInit) => Promise<Response> }
})
vi.mock('expo-sqlite/localStorage/install', () => ({}))
vi.mock('@mini/shared/lib/log', () => ({ record: (e: string, d?: unknown) => void H.logboek.push(`${e} ${d ?? ''}`) }))
vi.mock('../apps/polsslag/src/garmin/kluis', () => ({
  kluis: { lees: async (n: string) => H.kluis.get(n) ?? null, zet: async (n: string, w: string) => void H.kluis.set(n, w), wis: async (n: string) => void H.kluis.delete(n) },
}))
vi.mock('../apps/polsslag/src/garmin/net', () => ({ stuur: (a: string, o: RequestInit) => H.stuur(a, o) }))

import { isoVan, maandag, plus, stukken, vandaag, weekNummer } from '../apps/polsslag/src/garmin/datum'
import { kilometers, leesFit, maakSpoor, spoorUit } from '../apps/polsslag/src/garmin/fit'
import { leesDagen, leesEnergie, leesHart, leesNachten, leesSporten, tijdstip, vormVan } from '../apps/polsslag/src/garmin/lees'
import { maakFit, nep } from '../apps/polsslag/src/garmin/nep'
import { hoofdsport, weken } from '../apps/polsslag/src/reken/weken'
import { delen, glief, pasRoute, tussen } from '../apps/polsslag/src/reken/teken'
import { nl, tempoVan, tijd, uurMin } from '../apps/polsslag/src/reken/tekst'
import { verloop } from '../apps/polsslag/src/reken/verloop'

describe('datums', () => {
  it('telt weken zoals op de kalender', () => {
    expect(weekNummer('2026-12-31')).toBe(53)
    expect(weekNummer('2027-01-01')).toBe(53)
    expect(weekNummer('2027-01-04')).toBe(1)
    expect(maandag('2027-01-03')).toBe('2026-12-28')
  })
  it('knipt een periode zonder gaten of overlap', () => {
    expect(stukken('2026-01-01', '2026-02-05', 31)).toEqual([['2026-01-01', '2026-01-31'], ['2026-02-01', '2026-02-05']])
    expect(plus('2026-03-28', 2)).toBe('2026-03-30')
  })
})

describe('antwoorden van Garmin lezen', () => {
  it('begrijpt alle manieren waarop een tijdstip komt', () => {
    const ms = Date.UTC(2022, 7, 10, 9, 47, 59)
    for (const x of [ms, '2022-08-10T09:47:59', '2022-08-10 09:47:59', '2022-08-10T09:47:59.0', '2022-08-10T09:47:59Z', '2022-08-10T11:47:59+02:00', { date: '2022-08-10T09:47:59.0' }]) expect(tijdstip(x)).toBe(ms)
    for (const x of [null, undefined, '', 0, 'gisteren', {}]) expect(tijdstip(x)).toBeUndefined()
  })
  it('laat weg wat niet gemeten is en struikelt nergens over', () => {
    for (const x of [null, undefined, [], {}, '', { data: null }, { data: [null, 3, {}] }]) {
      expect(leesDagen(x)).toEqual({})
      expect(leesNachten(x)).toEqual({})
      expect(leesSporten(x)).toEqual([])
      expect(leesHart(x, '2026-12-31')).toEqual([])
      expect(leesEnergie(x)).toEqual({})
    }
    const d = leesDagen({ data: [{ calendarDate: '2026-12-30', includesWellnessData: true, movement: { steps: { value: 812 } }, stress: { avgLevel: -1 }, heartRate: { restingValue: 0 } }, { calendarDate: '2026-12-29', includesWellnessData: false, movement: { steps: { value: 0 } } }] })
    expect(d).toEqual({ '2026-12-30': { stappen: 812 } })
  })
  it('vindt de kolommen ook als Garmin ze anders neerzet', () => {
    const dag = '2026-12-31'
    const t = new Date(2026, 11, 31, 8, 0).getTime()
    expect(leesHart({ heartRateValueDescriptors: [{ index: 1, key: 'timestamp' }, { index: 0, key: 'heartrate' }], heartRateValues: [[61, t], [null, t + 120000], [300, t + 240000]] }, dag)).toEqual([[480, 61]])
    expect(leesEnergie([{ date: dag, bodyBatteryValuesArray: [[t, 'MEASURED', 55, 2]] }])).toEqual({ [dag]: [[480, 55]] })
    expect(leesEnergie([{ date: dag, bodyBatteryValuesArray: [[t, 55]] }])).toEqual({ [dag]: [[480, 55]] })
  })
  it('zet geen inhoud in het logboek', () => {
    expect(vormVan({ naam: 'geheim', hart: [51, 52], weg: null })).toBe('{naam:t hart:[2 n] weg:leeg}')
  })
})

describe('het bestand van het horloge', () => {
  const loop = { begin: Date.UTC(2026, 11, 31, 16, 32), duur: 2691, afstand: 8240 }
  it('leest route, afstand en hartslag, en rekent de pauze niet mee', () => {
    const M = leesFit(maakFit(loop))
    expect(M.at(-1)!.t).toBe(2691)
    expect(M.at(-1)!.afstand).toBeCloseTo(8240, 0)
    expect(M[0]!.lat).toBeCloseTo(51.98, 1)
    const k = kilometers(M)
    expect(k.map((x) => x.m)).toEqual([1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 240])
    expect(k.reduce((a, b) => a + b.sec, 0)).toBeCloseTo(2691, -1)
    for (const x of k.slice(0, 8)) expect(Math.abs(x.sec - 326.6)).toBeLessThan(2)
  })
  it('pakt het uit de zip en houdt het klein', () => {
    const s = spoorUit(zipSync({ 'x_ACTIVITY.fit': maakFit(loop) }))
    expect(s.tijd.length).toBeLessThanOrEqual(401)
    expect(s.tijd.at(-1)).toBe(2691)
    expect(() => spoorUit(zipSync({ 'x.gpx': new Uint8Array(3) }))).toThrow()
    expect(() => leesFit(maakFit(loop).slice(0, 900))).toThrow()
  })
  it('kan zonder route, zoals bij kracht', () => {
    const s = maakSpoor(leesFit(maakFit({ ...loop, afstand: 0 })))
    expect(s.plek.every((p) => p === null)).toBe(true)
    expect(s.kms).toEqual([])
    expect(glief(s)).toMatch(/^M/)
  })
})

describe('tekenen en rekenen', () => {
  it('verzint geen lijn waar niets gemeten is', () => {
    expect(delen([[0, 50], [2, 51], [60, 52], [62, 53]])).toHaveLength(2)
    expect(tussen([[0, 50], [10, 60]], 5, 20)).toEqual([[5, 55], [10, 60]])
  })
  it('houdt de verhoudingen van de kaart', () => {
    const p = pasRoute([[52, 5], [52.01, 5], [52.01, 5.02]], 100, 100, 10) as [number, number][]
    expect(p[1]![1]).toBeLessThan(p[0]![1])
    expect((p[2]![0] - p[1]![0]) / (p[0]![1] - p[1]![1])).toBeCloseTo(2 * Math.cos((52 * Math.PI) / 180), 2)
  })
  it('schrijft getallen zoals wij', () => {
    expect([nl(13130), nl(8.24, 1), nl(-0.04, 1), tijd(326.6), tijd(3849), uurMin(465), uurMin(59.7)]).toEqual(['13.130', '8,2', '0,0', '5:27', '1:04:09', '7:45', '1:00'])
    expect(tempoVan('trail_running').toon(1000 / 327)).toBe('5:27')
    expect(tempoVan('cycling').toon(7)).toBe('25,2')
  })
  it('telt alleen de hoofdsport in kilometers per week', () => {
    const s = (id: number, dag: string, soort: string, km: number) => ({ id, naam: '', soort, start: new Date(`${dag}T12:00`).getTime(), duur: 60, afstand: km * 1000 })
    const L = [s(4, '2026-12-31', 'running', 8), s(3, '2026-12-29', 'cycling', 40), s(2, '2026-12-27', 'trail_running', 10), s(1, '2026-09-01', 'running', 5)]
    const nu = new Date('2026-12-31T20:00').getTime()
    expect(hoofdsport(L, nu)).toBe('Hardlopen')
    const w = weken(L, 'Hardlopen', '2026-12-31')
    expect(w.slice(0, 2).map((x) => [x.nr, x.km, x.lijst.length])).toEqual([[53, 8, 2], [52, 10, 1]])
    expect(w.at(-1)!.lijst).toHaveLength(1)
  })
  it('vergelijkt eerlijk en laat vandaag weg als die nog loopt', () => {
    const dagen = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [plus('2026-12-31', -i), { stappen: i === 0 ? 100 : 10000, rust: i < 15 ? 49 : 52 }]))
    const v = verloop(dagen, 'stappen', 'maand', '2026-12-31')
    expect(v.gemiddeld).toBe(10000)
    expect(v.zin).toBe('Gelijk gebleven')
    expect(verloop(dagen, 'rust', 'maand', '2026-12-31').zin).toBe('3 lager dan de twee weken ervoor')
    const gisteren = verloop(dagen, 'stappen', 'maand', '2026-12-31', '2026-12-30')
    expect(gisteren.punten.at(-1)).toMatchObject({ v: 10000 })
    expect(gisteren.punten.at(-1)!.naam).not.toBe('Vandaag')
    expect(gisteren.assen[2]).toBe('30 dec')
    expect(verloop(dagen, 'vo2', 'maand', '2026-12-31')).toMatchObject({ gemiddeld: null, zin: '' })
    expect(verloop(dagen, 'rust', 'jaar', '2026-12-31').punten.at(-1)).toMatchObject({ naam: 'december', v: expect.closeTo(50.5, 0) })
  })
})

describe('ophalen', () => {
  let vragen: string[]
  let onderschep: ((url: URL, o: RequestInit) => Response | undefined) | null
  const zet = (opties?: Parameters<typeof nep>[0]) => {
    const echt = nep(opties)
    vragen = []
    onderschep = null
    H.stuur = async (a, o) => {
      const u = new URL(a)
      vragen.push(u.pathname)
      return onderschep?.(u, o) ?? echt(a, o)
    }
  }
  async function start() {
    vi.resetModules()
    const bron = await import('../apps/polsslag/src/garmin/bron')
    Object.assign(bron.tempo, { tussen: 0, druk: 1 })
    return { bron, sync: await import('../apps/polsslag/src/garmin/sync'), opslag: await import('../apps/polsslag/src/garmin/opslag') }
  }
  beforeEach(() => {
    H.opslag.clear()
    H.kluis.clear()
    H.logboek.length = 0
    zet()
  })
  const alles = async (s: Awaited<ReturnType<typeof start>>) => {
    await s.sync.ververs(true)
    await s.sync.oudeJaren()
  }

  it('haalt eerst vandaag en dan alle jaren, en staat er na een herstart nog', async () => {
    const s = await start()
    await s.sync.begin()
    await s.sync.koppel(' abc\n')
    await alles(s)
    const { dagen, sporten, stand, lijnen } = s.opslag
    expect(H.kluis.get('sleutel')).toBe('abc')
    expect(stand.get()).toMatchObject({ fout: null, bezig: false, oud: { klaar: true } })
    const oudste = Object.keys(dagen.get()).sort()[0]!
    expect(oudste).toBe(`${new Date().getFullYear() - 2}-03-14`)
    expect(Object.keys(dagen.get()).filter((d) => d < vandaag() && !dagen.get()[d]!.nacht)).toEqual([])
    expect(new Set(sporten.get().map((x) => x.id)).size).toBe(sporten.get().length)
    expect(sporten.get().length).toBeGreaterThan(200)
    expect(lijnen.get()[vandaag()]!.hart.length).toBeGreaterThan(0)

    const t = await start()
    await t.sync.begin()
    expect(t.opslag.dagen.get()).toEqual(dagen.get())
    expect(t.opslag.sporten.get()).toEqual(sporten.get())
    expect(t.opslag.stand.get()).toMatchObject({ gekoppeld: true, oud: { klaar: true } })
    vragen.length = 0
    await t.sync.ververs()
    expect(vragen).toEqual([])
  })
  it('weigert een verkeerde sleutel en bewaart hem niet', async () => {
    const s = await start()
    await expect(s.sync.koppel('fout')).rejects.toMatchObject({ soort: 'sleutel' })
    await expect(s.sync.koppel('offline')).rejects.toMatchObject({ soort: 'offline' })
    expect(H.kluis.size).toBe(0)
    expect(H.logboek.join()).not.toContain('offline')
  })
  it('haalt één nieuwe dagpas als de oude niet meer werkt, en zegt het als de sleutel op is', async () => {
    const s = await start()
    await s.sync.koppel('abc')
    await alles(s)
    let keer = 0
    onderschep = (u) => (u.pathname.includes('usersummary/daily') && keer++ === 0 ? new Response('', { status: 401 }) : undefined)
    vragen.length = 0
    await s.sync.ververs(true)
    expect(vragen.filter((v) => v.includes('token'))).toHaveLength(1)
    expect(s.opslag.stand.get().fout).toBeNull()
    onderschep = () => new Response('', { status: 401 })
    await s.sync.ververs(true)
    expect(s.opslag.stand.get()).toMatchObject({ fout: 'sleutel', gekoppeld: true })
    expect(Object.keys(s.opslag.dagen.get()).length).toBeGreaterThan(300)
  })
  it('gaat door als één soort gegevens niet lukt, en wacht als het te druk is', async () => {
    const s = await start()
    let druk = 2
    onderschep = (u) => (u.pathname.includes('/hrv/') ? new Response('', { status: 500 }) : u.pathname.includes('dailySleepSummaries') && druk-- > 0 ? new Response('', { status: 429 }) : undefined)
    await s.sync.koppel('abc')
    await alles(s)
    const gister = s.opslag.dagen.get()[plus(vandaag(), -1)]!
    expect(gister.nacht).toBeDefined()
    expect(gister.variatie).toBeUndefined()
    expect(s.opslag.stand.get().fout).toBeNull()
  })
  it('gaat na een onderbreking verder met het jaar waar het bleef', async () => {
    const s = await start()
    const jaar = new Date().getFullYear()
    onderschep = (u) => {
      if (u.searchParams.get('startDate') === `${jaar - 1}-01-01`) throw new TypeError('weg')
      return undefined
    }
    await s.sync.koppel('abc')
    await alles(s)
    expect(s.opslag.stand.get().oud).toMatchObject({ jaar: jaar - 1, klaar: false })
    zet()
    await s.sync.oudeJaren()
    expect(s.opslag.stand.get().oud!.klaar).toBe(true)
  })
  it('werkt met een leeg account', async () => {
    zet({ leeg: true })
    const s = await start()
    await s.sync.koppel('abc')
    await alles(s)
    expect(s.opslag.stand.get()).toMatchObject({ fout: null, horloge: null, oud: { klaar: true } })
    expect(s.opslag.sporten.get()).toEqual([])
  })
  it('wist alles bij ontkoppelen, tenzij je het terugzet', async () => {
    const s = await start()
    await s.sync.koppel('abc')
    await alles(s)
    const n = Object.keys(s.opslag.dagen.get()).length
    const terug = await s.sync.ontkoppel(20)
    await terug()
    await new Promise((r) => setTimeout(r, 30))
    expect(Object.keys(s.opslag.dagen.get()).length).toBe(n)
    await s.sync.ververs(true)
    await s.sync.ontkoppel(0)
    await new Promise((r) => setTimeout(r, 10))
    expect([...H.opslag.keys()]).toEqual([])
    expect(H.kluis.size).toBe(0)
  })
  it('bewaart de route, en onthoudt dat er geen bestand is', async () => {
    const s = await start()
    await s.sync.koppel('abc')
    await alles(s)
    const loop = s.opslag.sporten.get().find((x) => x.soort === 'running')!
    expect(await s.sync.zorgSpoor(loop.id)).toBe(true)
    expect(s.opslag.leesSpoor(loop.id)!.plek[0]).not.toBeNull()
    onderschep = () => new Response('', { status: 404 })
    expect(await s.sync.zorgSpoor(1)).toBe(true)
    expect(s.opslag.leesSpoor(1)).toBeNull()
    expect(isoVan(loop.start) <= vandaag()).toBe(true)
  })
})
