import { beforeEach, describe, expect, it, vi } from 'vitest'

// Zonder Client ID draait alles tegen de Spotify van papier
vi.mock('expo-sqlite/localStorage/install', () => ({}))
vi.mock('../packages/samen', () => ({ samen: null }))
vi.mock('expo-constants', () => ({ default: { deviceName: 'Mijn telefoon' } }))
vi.mock('expo-crypto', () => ({}))
vi.mock('expo-web-browser', () => ({}))
vi.mock('expo-haptics', () => ({}))
vi.mock('react-native', () => ({ Linking: { openURL: async () => {} }, AppState: { currentState: 'background', addEventListener: () => ({ remove: () => {} }) } }))
vi.mock('../apps/muziek/src/spotify/kluis', () => ({ kluis: {} }))
vi.mock('../apps/muziek/src/spotify/lokaal', () => ({ lokaal: { geinstalleerd: () => true, verbind: async () => {}, los: () => {} } }))
vi.hoisted(() => {
  const la = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => la.get(k) ?? null, setItem: (k: string, w: string) => void la.set(k, w), removeItem: (k: string) => void la.delete(k) })
})
const router = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn(), canGoBack: () => true, setParams: vi.fn(), dismissTo: vi.fn() }))
vi.mock('expo-router', () => ({ router }))

import { describeActions, runAction } from '../packages/shared/agent/define'
import { best, plain } from '../packages/shared/agent/find'
import { path } from '../packages/shared/agent/screen'
import { acties } from '../apps/muziek/src/claude/acties'
import { plaatVan } from '../apps/muziek/src/claude/vind'
import { opTafel } from '../apps/muziek/src/components/tafelStand'
import { albums, favorieten, laadBieb, voorraad } from '../apps/muziek/src/spotify/bieb'
import { inlog } from '../apps/muziek/src/spotify/inlog'
import { nummerNu, speler } from '../apps/muziek/src/spotify/speler'
import type { Album } from '../apps/muziek/src/spotify/vormen'

const doe = (naam: string, input: object = {}, late = false) => runAction(acties, naam, input, { late })

beforeEach(async () => {
  inlog.set({ klaar: true, binnen: true })
  await laadBieb()
  router.push.mockClear()
})

describe('Claude bedient Muziek', () => {
  it('gaat naar de artiest en zet daarna de plaat op, met een weg terug', async () => {
    await doe('speel', { wat: 'album', naam: 'avondlicht' })
    router.push.mockClear()
    const klaar = await doe('speel', { wat: 'artiest', naam: 'kade' })
    expect(router.push.mock.calls).toEqual([['/artiest/art-zuid'], ['/draaitafel']])
    expect(klaar).toMatchObject({ said: 'zette Zuidwester op', result: { speelt: { titel: 'Windkracht acht', artiest: 'De Kade' } } })
    expect(speler.get().plaat?.bron.titel).toBe('Zuidwester')
    await klaar.back!.run()
    await vi.waitFor(() => expect(speler.get().plaat?.bron.titel).toBe('Avondlicht'))
  })
  it('legt de draaitafel op tafel en zet hem weer rechtop', async () => {
    await doe('speel', { wat: 'album', naam: 'avondlicht' })
    expect(await doe('open', { scherm: 'op_tafel' })).toMatchObject({ result: { open: 'op_tafel' } })
    expect(opTafel.get()).toBe(true)
    expect(router.push).toHaveBeenLastCalledWith('/draaitafel')
    await doe('open', { scherm: 'draaitafel' })
    expect(opTafel.get()).toBe(false)
  })
  it('speelt een lijst vanaf een nummer, en een los nummer', async () => {
    await doe('speel', { wat: 'lijst', naam: 'koken', vanaf: 6 })
    expect(speler.get()).toMatchObject({ kant: 1, nr: 0, speelt: true })
    await doe('speel', { wat: 'nummer', naam: 'nat haar' })
    expect(nummerNu(speler.get())?.titel).toBe('Nat haar')
    await expect(doe('speel', { wat: 'lijst', naam: 'koken', vanaf: 99 })).rejects.toThrow('Zoveel nummers')
    await expect(doe('speel', { wat: 'artiest', naam: 'zzz' })).rejects.toThrow('niet gevonden')
  })
  it('laat spelen wat er al speelt als de app pas later openging', async () => {
    await doe('speel', { wat: 'album', naam: 'Glas' })
    expect((await doe('speel', { wat: 'album', naam: 'Nachttrein' }, true)).result).toMatchObject({ opgezet: false })
    expect(speler.get().plaat?.bron.titel).toBe('Glas')
  })
  it('bedient de knoppen en zegt wat al goed stond', async () => {
    await doe('speel', { wat: 'album', naam: 'Glas' })
    expect((await doe('bedien', { knop: 'pauze' })).said).toMatch('pauze')
    expect((await doe('bedien', { knop: 'pauze' })).result).toEqual({ stond_al_goed: true })
    await doe('bedien', { knop: 'speel_verder' })
    expect((await doe('bedien', { knop: 'volgende' })).result).toMatchObject({ speelt: { titel: 'Breekpunt' } })
    await doe('spoel', { nummer: 'ruit', seconden: 20 })
    expect((await doe('stand')).result).toMatchObject({ nummer: { titel: 'Ruit', seconden: 20 }, van: 'Glas' })
    await expect(doe('spoel', { seconden: 9000 })).rejects.toThrow('duurt maar')
  })
  it('stelt volume en speaker in en kan dat terugzetten', async () => {
    await doe('speel', { wat: 'album', naam: 'Glas' })
    await doe('stand')
    const r = await doe('instellen', { volume: 20, speaker: 'woonkamer' })
    expect(r.said).toBe('verplaatste de muziek naar Woonkamer en zette het volume op 20')
    await r.back!.run()
    expect((await doe('stand')).result).toMatchObject({ speaker: { naam: 'Deze telefoon', volume: 45 } })
    await expect(doe('instellen', { speaker: 'zolder' })).rejects.toThrow('Woonkamer')
  })
  it('wijzigt lijsten en favorieten, heen en terug', async () => {
    const aantal = favorieten.get()!.length
    const erbij = await doe('zet_in_lijst', { lijst: 'favorieten', naam: 'Laatste tram' })
    expect(favorieten.get()!.length).toBe(aantal + 1)
    await erbij.back!.run()
    expect(favorieten.get()!.length).toBe(aantal)
    await doe('maak_lijst', { naam: 'Proeflijst' })
    expect((await doe('zet_in_lijst', { lijst: 'proeflijst', naam: 'Monstera' })).said).toBe('zette Monstera in Proeflijst')
    expect((await doe('open', { scherm: 'lijst', naam: 'proeflijst' })).result).toMatchObject({ aantal: 1 })
    await doe('haal_uit_lijst', { lijst: 'proeflijst', naam: 'monstera' })
    await expect(doe('haal_uit_lijst', { lijst: 'proeflijst', naam: 'monstera' })).rejects.toThrow('staat niet in')
    await expect(doe('zet_in_lijst', { lijst: 'bestaat niet', naam: 'Eb' })).rejects.toThrow('geen eigen lijst')
  })
  it('zoekt zichtbaar, en opent niet nog eens wat al open is', async () => {
    await doe('zoek', { tekst: 'av' })
    expect(router.push).toHaveBeenCalledWith({ pathname: '/zoek', params: { q: 'av' } })
    path.set('/artiest/art-zuid')
    router.push.mockClear()
    await doe('open', { scherm: 'artiest', naam: 'De Kade' })
    expect(router.push).not.toHaveBeenCalled()
    path.set('/')
  })
  it('legt tien platen in de bak, zet er een vooraan en ververst met een weg terug', async () => {
    path.set('/album/glas')
    const bak = (await doe('open', { scherm: 'platenbak' })).result as { platen: { titel: string; jaar: string; waarom: string }[] }
    expect(router.dismissTo).toHaveBeenCalledWith('/')
    path.set('/')
    expect(bak.platen).toHaveLength(10)
    expect(bak.platen.filter((p) => Number(p.jaar) < 2000)).toHaveLength(4)
    expect(bak.platen.every((p) => /^(In je albums sinds 20|Je bewaarde ‘)/.test(p.waarom))).toBe(true)
    const derde = bak.platen[2]!.titel
    expect((await doe('open', { scherm: 'platenbak', naam: derde })).result).toMatchObject({ vooraan: derde })
    expect((await doe('stand')).result).toMatchObject({ scherm: 'platenbak', vooraan_in_de_bak: derde })
    await expect(doe('open', { scherm: 'platenbak', naam: 'zzz' })).rejects.toThrow('niet in de platenbak')
    const anders = await doe('tien_andere_platen')
    expect((anders.result as typeof bak).platen).not.toEqual(bak.platen)
    await anders.back!.run()
    expect((await doe('open', { scherm: 'platenbak' })).result).toMatchObject({ platen: bak.platen, vooraan: derde })
  })
  it('opent de bibliotheek op het goede tabblad', async () => {
    await doe('open', { scherm: 'albums' })
    expect(router.push).toHaveBeenCalledWith('/bibliotheek')
  })
  it('vult Ontdek met twintig albums van buiten je kast, en later bij', async () => {
    const een = (await doe('open', { scherm: 'ontdek' })).result as { titel: string; vak: string; waarom: string; artiest: string }[]
    expect(router.push).toHaveBeenCalledWith('/ontdek')
    expect(een.filter((t) => t.vak === 'besproken').length).toBeGreaterThanOrEqual(5)
    expect(een.filter((t) => t.vak === 'vroeger')).toHaveLength(6)
    expect(een.map((t) => t.waarom)).toEqual(expect.arrayContaining(['Besproken door 3voor12 en Pitchfork', 'Stereogum noemt Otto Lind, uit je likes', '3voor12 noemt Noor Vesting, uit je likes']))
    expect(een.some((t) => albums.get()!.some((a) => a.titel === t.titel))).toBe(false)
    const weg = await doe('niet_voor_mij', { naam: een[0]!.titel })
    expect(voorraad.get()!.tips).toHaveLength(een.length - 1)
    await weg.back!.run()
    expect(voorraad.get()!.tips.map((t) => t.titel)).toEqual(een.map((t) => t.titel))
    // Binnen twee dagen verandert er niets, erna komt er bij
    await doe('open', { scherm: 'ontdek' })
    expect(voorraad.get()!.tips.map((t) => t.titel)).toEqual(een.map((t) => t.titel))
    ;(globalThis as unknown as { nepEditie: () => void }).nepEditie()
    voorraad.set((v) => v && { ...v, gevuld: v.gevuld - 48 * 3_600_000, tips: v.tips.map((t) => ({ ...t, op: t.op - 48 * 3_600_000 })) })
    await doe('open', { scherm: 'ontdek' })
    const twee = voorraad.get()!.tips
    expect(twee.some((t) => !een.some((e) => e.titel === t.titel))).toBe(true)
    expect(twee.length).toBeLessThanOrEqual(20)
    await expect(doe('niet_voor_mij', { naam: 'zzz' })).rejects.toThrow('niet op Ontdek')
  })
  it('wacht bij het openen tot Spotify bekend is', async () => {
    inlog.set({ klaar: false, binnen: false })
    const straks = doe('stand')
    inlog.set({ klaar: true, binnen: true })
    await expect(straks).resolves.toHaveProperty('result.scherm')
  })
  it('weigert netjes zonder Spotify', async () => {
    inlog.set({ klaar: true, binnen: false })
    await expect(doe('stand')).rejects.toThrow('nog niet aan Spotify gekoppeld')
  })
  it('past in de database en heeft geldige namen', () => {
    const lijst = describeActions(acties)
    expect(JSON.stringify(lijst).length).toBeLessThan(60_000)
    for (const a of lijst) expect(`${a.name}`).toMatch(/^[a-z_]{1,40}$/)
  })
})

it('hoort namen zoals je ze uitspreekt', () => {
  expect(plain('The Beatles')).toBe('beatles')
  expect(plain('Beyoncé & JAY-Z')).toBe('beyonce en jay z')
  expect(best(['Avondlicht live', 'Avondlicht'], 'avondlicht', (x) => x)).toBe('Avondlicht')
  const a = (id: string, jaar: string, aantal: number) => ({ id, jaar, aantal }) as Album
  const platen = [a('single', '2026', 1), a('oud', '2010', 10), a('nieuw', '2024', 9)]
  expect(plaatVan(platen, [])?.id).toBe('nieuw')
  expect(plaatVan(platen, [a('oud', '2010', 10)])?.id).toBe('oud')
  expect(plaatVan([platen[0]!], [])?.id).toBe('single')
})
