import { beforeEach, describe, expect, it, vi } from 'vitest'

const opslag = vi.hoisted(() => new Map<string, string>())
vi.hoisted(() => {
  process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID = 'proefnummer'
})
vi.mock('expo-sqlite/localStorage/install', () => ({}))
vi.mock('../packages/samen', () => ({ samen: null }))
vi.mock('expo-constants', () => ({ default: { deviceName: 'Mijn telefoon' } }))
vi.mock('expo-crypto', () => ({}))
vi.mock('expo-web-browser', () => ({}))
vi.mock('expo-haptics', () => ({}))
vi.mock('react-native', () => ({ Linking: { openURL: async () => {} }, AppState: { addEventListener: () => ({ remove: () => {} }) } }))
vi.hoisted(() => {
  const la = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => la.get(k) ?? null, setItem: (k: string, w: string) => void la.set(k, w), removeItem: (k: string) => void la.delete(k) })
})
vi.mock('../apps/muziek/src/spotify/kluis', () => ({
  kluis: { lees: async (n: string) => opslag.get(n) ?? null, zet: async (n: string, w: string) => void opslag.set(n, w), wis: async (n: string) => void opslag.delete(n) },
}))
const lokaal = vi.hoisted(() => ({ geinstalleerd: vi.fn(() => true), verbind: vi.fn(async () => {}), speel: vi.fn(async () => {}), doe: vi.fn(async () => {}), los: vi.fn() }))
vi.mock('../apps/muziek/src/spotify/lokaal', () => ({ lokaal }))

import { logText } from '../packages/shared/lib/log'
import { currentToast } from '../packages/shared/lib/toast'
import { albumKanten, armHoek, banden, lijstKanten, plekOp, speelduur, straalVan, tafelVoor, zoekPlek } from '../apps/muziek/src/muziek/kanten'
import { contrast, kiesKleur, tintVan } from '../packages/shared/lib/tint'
import { uitleg, vraag } from '../apps/muziek/src/spotify/api'
import { favorieten, ik, voegSamen } from '../apps/muziek/src/spotify/bieb'
import { beginInlog, inlog, rondAf } from '../apps/muziek/src/spotify/inlog'
import { apparaten, buur, dezeTelefoon, kijk, leg, losPlaat, nummerNu, plekNu, slaWachtrijOver, speelHier, speelOp, speler, stopSpeler, volgende, wachttijd, wissel, type Plaat } from '../apps/muziek/src/spotify/speler'
import { beeld, naarLijst, naarNummer, type Nummer } from '../apps/muziek/src/spotify/vormen'

const nummer = (id: string, meer: Partial<Nummer> = {}): Nummer => ({ uri: `spotify:track:${id}`, titel: id, artiest: 'a', artiestId: null, album: '', albumId: null, hoes: null, hoesKlein: null, duur: 200_000, schijf: 1, speelbaar: true, ...meer })
const reeks = (n: number, meer = {}) => Array.from({ length: n }, (_, i) => nummer(`n${i}`, meer))

describe('de plaat', () => {
  it('verdeelt albums en lijsten over kanten zonder iets kwijt te raken', () => {
    expect(albumKanten(reeks(9)).map((k) => k.length)).toEqual([5, 4])
    expect(albumKanten(reeks(3)).map((k) => k.length)).toEqual([3])
    expect(albumKanten(reeks(22)).map((k) => k.length)).toEqual([6, 6, 5, 5])
    expect(albumKanten([...reeks(8), ...reeks(5, { schijf: 2 })]).map((k) => k.length)).toEqual([4, 4, 3, 2])
    expect(lijstKanten(reeks(12)).map((k) => k.length)).toEqual([5, 5, 2])
    expect(lijstKanten([])).toEqual([])
  })
  it('vindt een nummer dat vaker voorkomt op de eerstvolgende plek', () => {
    const k = [[nummer('a'), nummer('b')], [nummer('a')]]
    expect(zoekPlek(k, 'spotify:track:a')).toEqual({ kant: 0, nr: 0 })
    expect(zoekPlek(k, 'spotify:track:a', { kant: 0, nr: 1 })).toEqual({ kant: 1, nr: 0 })
    expect(zoekPlek(k, 'spotify:track:z')).toBeNull()
    expect(zoekPlek([[nummer('a', { anders: 'spotify:track:x' })]], 'spotify:track:x')).toEqual({ kant: 0, nr: 0 })
  })
  it('geeft lange nummers een brede band en vindt de plek onder de naald terug', () => {
    const b = banden([{ duur: 100_000 }, { duur: 300_000 }], 200, 80)
    expect(b[0]!.binnen).toBeCloseTo(170)
    expect(b[1]!.binnen).toBeCloseTo(80)
    const r = straalVan(b[1]!, 90_000)
    expect(plekOp(b, r)).toEqual({ nr: 1, ms: expect.closeTo(90_000, 0) })
    expect(plekOp(b, 999).nr).toBe(0)
    expect(plekOp(b, 1)).toEqual({ nr: 1, ms: 299_000 })
  })
  it('zet de naald precies op de groef, staand en liggend', () => {
    for (const t of [tafelVoor(390, 844, 0), tafelVoor(412, 915, 40), tafelVoor(360, 640, 24), tafelVoor(844, 390, 0)]) {
      for (const deel of [0.98, 0.7, 0.42]) {
        const h = ((armHoek(t, t.r * deel) + 90) * Math.PI) / 180
        expect(Math.hypot(t.px + t.l * Math.cos(h) - t.mx, t.py + t.l * Math.sin(h) - t.my)).toBeCloseTo(t.r * deel, 3)
      }
    }
  })
  it('houdt liggend de hele plaat, het plateau en de arm in beeld', () => {
    for (const [b, h] of [[844, 390], [915, 412], [640, 360], [1280, 800]] as const) {
      const t = tafelVoor(b, h, 0)
      const rand = (t.r * 193) / 184
      expect(t.mx - rand).toBeGreaterThanOrEqual(0)
      expect(t.my + rand).toBeLessThanOrEqual(h)
      expect(armHoek(t, t.r * 0.98)).toBeGreaterThan(t.rust)
      expect(t.px + (844 - 456) * (t.r / 184)).toBeLessThanOrEqual(b)
    }
  })
  it('schrijft de speelduur gewoon op', () => {
    expect(speelduur(44 * 60_000)).toBe('44 min')
    expect(speelduur(125 * 60_000)).toBe('2 uur en 5 min')
    expect(speelduur(120 * 60_000)).toBe('2 uur')
  })
})

describe('kleur', () => {
  it('blijft leesbaar bij elke hoes', () => {
    for (const kleur of ['#FFE600', '#000000', '#FFFFFF', '#00FF88', '#C4512F', '#101040', '#808080']) {
      const t = tintVan(kleur)
      expect(contrast(t.tekst, t.licht)).toBeGreaterThan(4.5)
      expect(contrast(t.tekstDonker, t.donker)).toBeGreaterThan(4.5)
      expect(contrast(t.kl, '#FFFFFF')).toBeGreaterThan(3.5)
      expect(contrast('#17191B', t.zacht)).toBeGreaterThan(7)
    }
  })
  it('kiest een sprekende kleur boven een grijs vlak', () => {
    expect(kiesKleur([{ kleur: '#E0E0E0', deel: 0.6 }, { kleur: '#C4512F', deel: 0.2 }, { kleur: '#00FF00', deel: 0.001 }])).toBe('#C4512F')
  })
})

describe('antwoorden van Spotify', () => {
  it('leest nummers, ook lokale en verdwenen', () => {
    expect(naarNummer(null)).toBeNull()
    expect(naarNummer({ uri: 'spotify:episode:1', type: 'episode' })).toBeNull()
    expect(naarNummer({ uri: 'spotify:local:x', name: 'x', is_local: true, artists: [], album: { images: [] } })).toMatchObject({ speelbaar: false, hoes: null })
  })
  it('kiest de kleinste hoes die groot genoeg is', () => {
    const b = [640, 300, 64].map((width) => ({ url: `${width}`, width }))
    expect([beeld(b, 600), beeld(b, 200), beeld([], 200), beeld([{ url: 'x', width: null }], 200)]).toEqual(['640', '300', null, 'x'])
  })
  it('weet welke lijst van mij is', () => {
    expect(naarLijst({ id: '1', owner: { id: 'ik' }, items: { total: 3 } }, 'ik')).toMatchObject({ vanMij: true, aantal: 3 })
    expect(naarLijst({ id: '1', owner: { id: 'ander' } }, 'ik').vanMij).toBe(false)
  })
  it('plakt nieuwe favorieten ervoor, of geeft op als er meer veranderde', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((x) => nummer(x))
    expect(voegSamen([d!, a!], [a!, b!, c!], 4)).toEqual([d, a, b, c])
    expect(voegSamen([d!, a!], [a!, b!, c!], 3)).toBeNull()
    expect(voegSamen([d!], [a!], 9)).toBeNull()
  })
})

// ---- met een nagemaakte Spotify aan de andere kant van de lijn
type Antwoord = { status?: number; json?: unknown; kop?: Record<string, string> }
let vragen: { wat: string; lijf: string | null }[] = []
let antwoord: (wat: string) => Antwoord
const goed = { access_token: 'A', expires_in: 3600, refresh_token: 'R2' }
beforeEach(async () => {
  vi.useRealTimers()
  vragen = []
  antwoord = () => ({ status: 204 })
  vi.stubGlobal('fetch', async (url: string, o: RequestInit = {}) => {
    const wat = `${o.method ?? 'GET'} ${url.replace('https://api.spotify.com/v1', '')}`
    vragen.push({ wat, lijf: (o.body as string) ?? null })
    const { status = 200, json, kop } = antwoord(wat)
    return new Response(json === undefined ? null : JSON.stringify(json), { status, headers: kop })
  })
  opslag.set('sleutels', JSON.stringify({ toegang: 'sleutel-1', verloopt: Date.now() + 1e6, vernieuw: 'R1' }))
  await beginInlog()
  stopSpeler()
  speler.set((nu) => ({ ...nu, plaat: null, kant: 0, nr: 0, ms: 0, speelt: false, door: false, apparaat: null }))
  lokaal.verbind.mockClear()
  lokaal.speel.mockClear()
  lokaal.doe.mockReset()
})
const plaat = (n = 9): Plaat => ({ bron: { soort: 'album', id: 'x', titel: 'X', onder: 'a' }, kanten: albumKanten(reeks(n)) })

describe('toegang', () => {
  it('vernieuwt één keer bij een verlopen sleutel, ook met drie vragen tegelijk', async () => {
    let vers = false
    antwoord = (wat) => (wat.includes('/api/token') ? ((vers = true), { json: goed }) : vers ? { json: { id: 'ik' } } : { status: 401, json: {} })
    await Promise.all([vraag('GET', '/me'), vraag('GET', '/me'), vraag('GET', '/me')])
    expect(vragen.filter((v) => v.wat.includes('token'))).toHaveLength(1)
    expect(JSON.parse(opslag.get('sleutels')!)).toMatchObject({ toegang: 'A', vernieuw: 'R2' })
  })
  it('logt alleen uit als Spotify de toestemming intrekt', async () => {
    antwoord = (wat) => (wat.includes('token') ? { status: 503, json: {} } : { status: 401, json: {} })
    await expect(vraag('GET', '/me')).rejects.toThrow()
    expect(inlog.get().binnen).toBe(true)
    antwoord = (wat) => (wat.includes('token') ? { status: 400, json: { error: 'invalid_grant' } } : { status: 401, json: {} })
    await expect(vraag('GET', '/me')).rejects.toThrow()
    expect(inlog.get().binnen).toBe(false)
    expect(opslag.has('sleutels')).toBe(false)
  })
  it('neemt alleen een antwoord aan dat bij deze poging hoort', async () => {
    opslag.set('inloggen', JSON.stringify({ geheim: 'g', state: 's' }))
    expect(await rondAf({ code: 'c', state: 'vreemd' })).toMatch(/lukte niet/)
    expect(vragen).toHaveLength(0)
    opslag.set('inloggen', JSON.stringify({ geheim: 'g', state: 's' }))
    antwoord = () => ({ json: goed })
    expect(await rondAf({ code: 'c', state: 's' })).toBeNull()
    expect(vragen[0]!.lijf).toContain('code_verifier=g')
  })
})

describe('spelen', () => {
  it('speelt een album vanaf het gekozen nummer', async () => {
    expect(await leg(plaat(), 1, 2)).toBe(true)
    expect(vragen[0]).toEqual({ wat: 'PUT /me/player/play', lijf: JSON.stringify({ context_uri: 'spotify:album:x', offset: { uri: 'spotify:track:n7' }, position_ms: 0 }) })
    expect(speler.get()).toMatchObject({ kant: 1, nr: 2, speelt: true })
  })
  it('maakt de Spotify-app op de telefoon wakker als er niets aanstaat', async () => {
    let keer = 0
    antwoord = (wat) =>
      wat.endsWith('/devices') ? { json: { devices: [{ id: 'tel', name: 'Mijn telefoon', type: 'Smartphone' }] } } : wat.includes('/play') && !keer++ ? { status: 404, json: { error: { reason: 'NO_ACTIVE_DEVICE' } } } : { status: 204 }
    expect(await leg(plaat())).toBe(true)
    expect(lokaal.verbind).toHaveBeenCalledOnce()
    expect(vragen.at(-1)!.wat).toBe('PUT /me/player/play?device_id=tel')
  })
  const sonos = { id: 'sonos', naam: 'Keuken + 1', soort: 'Speaker', actief: true, volume: 28, vast: true }
  const weiger = () => ({ status: 403, json: { error: { reason: 'UNKNOWN' } } })
  it('bedient een speaker die het web weigert via de Spotify-app', async () => {
    speler.set((nu) => ({ ...nu, plaat: plaat(), apparaat: sonos }))
    expect(await wissel()).toBe(true)
    expect(await leg({ ...plaat(), kanten: [[nummer('a', { plek: 0 }), nummer('b', { plek: 1 })]] }, 0, 1)).toBe(true)
    expect(vragen).toEqual([])
    expect(lokaal.doe.mock.calls).toEqual([['hervat', 0, '']])
    expect(lokaal.speel).toHaveBeenCalledWith('spotify:album:x', 1)
  })
  it('probeert de Spotify-app ook als Spotify pas bij de opdracht weigert', async () => {
    speler.set((nu) => ({ ...nu, plaat: plaat(), speelt: true }))
    antwoord = weiger
    expect(await wissel()).toBe(true)
    expect(lokaal.doe).toHaveBeenCalledWith('pauze', 0, '')
  })
  it('toont ook een speaker die het web weigert, en legt uit waar je hem kiest', async () => {
    speler.set((nu) => ({ ...nu, plaat: plaat(), speelt: true }))
    antwoord = (wat) => (wat.endsWith('/devices') ? { json: { devices: [{ id: 'sonos', name: 'Keuken + 1', type: 'Speaker', is_restricted: true }] } } : weiger())
    const [keuken] = await apparaten()
    expect(keuken).toMatchObject({ naam: 'Keuken + 1', vast: true })
    expect(await speelOp(keuken!)).toBe(false)
    expect(speler.get().apparaat).toBeNull()
    expect(currentToast.get()).toMatchObject({ text: expect.stringContaining('Kies Keuken + 1 één keer in Spotify'), action: { label: 'Open Spotify' } })
  })
  it('biedt deze telefoon aan als ook de Spotify-app het niet kan', async () => {
    speler.set((nu) => ({ ...nu, plaat: plaat(), apparaat: sonos }))
    lokaal.doe.mockRejectedValueOnce(new Error('nee'))
    expect(await wissel()).toBe(false)
    expect(currentToast.get()).toMatchObject({ text: 'Keuken + 1 luistert niet naar deze app.', action: { label: 'Speel hier' } })
    antwoord = (wat) => (wat.endsWith('/devices') ? { json: { devices: [{ id: 'tel', name: 'Mijn telefoon', type: 'Smartphone' }] } } : { status: 204 })
    expect(await speelHier(true)).toBe(true)
    expect(vragen.at(-1)).toEqual({ wat: 'PUT /me/player', lijf: JSON.stringify({ device_ids: ['tel'], play: true }) })
  })
  it('legt alles terug als het niet lukt', async () => {
    await leg(plaat())
    antwoord = () => ({ status: 403, json: { error: { reason: 'PREMIUM_REQUIRED' } } })
    expect(await wissel()).toBe(false)
    expect(speler.get().speelt).toBe(true)
  })
  it('zet na lange stilte de plaat opnieuw op bij hetzelfde moment', async () => {
    speler.set((nu) => ({ ...nu, plaat: plaat(), nr: 1, ms: 42_000, speelt: false }))
    let keer = 0
    antwoord = () => (keer++ ? { status: 204 } : { status: 404, json: { error: { reason: 'NO_ACTIVE_DEVICE' } } })
    expect(await wissel()).toBe(true)
    expect(JSON.parse(vragen.at(-1)!.lijf!)).toMatchObject({ position_ms: 42_000, offset: { uri: 'spotify:track:n1' } })
  })
  it('gaat aan het eind van een kant door op de volgende', () => {
    const s = { ...speler.get(), plaat: plaat(), kant: 0, nr: 4 }
    expect(buur(s, 1)).toEqual({ kant: 1, nr: 0 })
    expect(buur({ ...s, kant: 1, nr: 0 }, -1)).toEqual({ kant: 0, nr: 4 })
    expect(buur({ ...s, kant: 1, nr: 3 }, 1)).toBeNull()
    expect(buur({ ...s, door: true }, 1)).toBeNull()
  })
  it('volgt wat Spotify doet en negeert een antwoord van voor je laatste tik', async () => {
    await leg(plaat())
    const stand = (i: number, uit: string | null = 'spotify:album:x') => ({ json: { item: { uri: `spotify:track:n${i}`, name: 't', artists: [], duration_ms: 200_000 }, context: uit && { uri: uit }, progress_ms: 5000, is_playing: true } })
    antwoord = () => stand(6)
    await kijk()
    expect(speler.get()).toMatchObject({ kant: 1, nr: 1 })
    expect(plekNu(speler.get())).toBeGreaterThanOrEqual(5000)
    const oud = kijk()
    void volgende()
    await oud
    expect(speler.get()).toMatchObject({ kant: 1, nr: 2 })
    antwoord = () => stand(99, null)
    await kijk()
    expect(speler.get().plaat!.bron.soort).toBe('los')
  })
  const draait = (id: string, meer: Record<string, unknown> = {}) => ({ json: { item: { uri: `spotify:track:${id}`, name: id, artists: [{ name: 'a' }], duration_ms: 200_000 }, context: null, progress_ms: 1000, is_playing: true, ...meer } })
  it('springt niet terug als Spotify nog even het vorige nummer meldt', async () => {
    await leg(losPlaat(nummer('oud')))
    antwoord = () => draait('oud')
    await kijk()
    antwoord = (wat) => (wat.startsWith('GET') ? draait('oud') : { status: 204 })
    await leg(losPlaat(nummer('nieuw')))
    await kijk()
    await kijk()
    expect(nummerNu(speler.get())!.titel).toBe('nieuw')
    antwoord = () => draait('nieuw', { context: { uri: 'spotify:album:y' } })
    await kijk()
    expect(speler.get().plaat!.bron.soort).toBe('los')
    // Daarna telt weer gewoon wat Spotify zegt
    antwoord = () => draait('oud')
    await kijk()
    expect(nummerNu(speler.get())!.titel).toBe('oud')
  })
  it('springt ook niet terug terwijl de opdracht nog onderweg is', async () => {
    speler.set((nu) => ({ ...nu, plaat: losPlaat(nummer('oud')), speelt: true, apparaat: sonos }))
    let klaar = () => {}
    lokaal.speel.mockImplementationOnce(() => new Promise<void>((k) => (klaar = k)))
    antwoord = () => draait('oud')
    const bezig = leg(losPlaat(nummer('nieuw')))
    await kijk()
    expect(nummerNu(speler.get())!.titel).toBe('nieuw')
    klaar()
    await bezig
  })
  it('zegt het als Spotify het nieuwe nummer echt niet overneemt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    await leg(losPlaat(nummer('oud')))
    await leg(losPlaat(nummer('nieuw')))
    antwoord = () => draait('oud')
    vi.setSystemTime(Date.now() + 30_000)
    await kijk()
    expect(nummerNu(speler.get())!.titel).toBe('oud')
    expect(currentToast.get()).toMatchObject({ text: 'Spotify bleef bij oud.', action: { label: 'Probeer opnieuw' } })
  })
  it('volgt meteen als je intussen in Spotify zelf iets anders koos', async () => {
    await leg(losPlaat(nummer('oud')))
    await leg(losPlaat(nummer('nieuw')))
    antwoord = () => draait('heel anders')
    await kijk()
    expect(nummerNu(speler.get())!.titel).toBe('heel anders')
  })
  it('draait pauze niet terug door een oud antwoord', async () => {
    await leg(losPlaat(nummer('a')))
    antwoord = () => draait('a')
    await kijk()
    await wissel()
    await kijk()
    expect(speler.get().speelt).toBe(false)
  })
  it('stuurt bij snel tikken alleen het laatste nummer, en in volgorde', async () => {
    speler.set((nu) => ({ ...nu, apparaat: sonos }))
    let klaar = () => {}
    lokaal.speel.mockImplementationOnce(() => new Promise<void>((k) => (klaar = k)))
    const drie = [leg(losPlaat(nummer('a'))), leg(losPlaat(nummer('b'))), leg(losPlaat(nummer('c')))]
    await vi.waitFor(() => expect(lokaal.speel).toHaveBeenCalledOnce())
    klaar()
    await Promise.all(drie)
    expect(lokaal.speel.mock.calls.map(([u]: unknown[]) => u)).toEqual(['spotify:track:a', 'spotify:track:c'])
  })
  it('speelt favorieten op een Sonos als lijst, zonder de wachtrij te vullen', async () => {
    speler.set((nu) => ({ ...nu, apparaat: sonos }))
    ik.set('mij')
    favorieten.set(reeks(6))
    antwoord = (wat) => (wat === 'GET /me/player' ? draait('n2') : { status: 204 })
    await leg({ bron: { soort: 'favorieten', id: 'f', titel: 'F', onder: '' }, kanten: [reeks(6).slice(2)] })
    expect(lokaal.speel).toHaveBeenCalledWith('spotify:user:mij:collection', 2)
    expect(lokaal.speel).toHaveBeenCalledOnce()
    expect(lokaal.doe).not.toHaveBeenCalled()
    favorieten.set(null)
  })
  it('zegt het als de wachtrij van Spotify voorgaat op het album, en slaat hem over', async () => {
    // Zo stond het op 2 januari in het logboek: na elk nummer van het album een favoriet
    speler.set((nu) => ({ ...nu, apparaat: sonos }))
    let over = ['fav1', 'fav2']
    const item = (id: string) => ({ uri: `spotify:track:${id}`, name: id, artists: [{ name: id }], duration_ms: 200_000 })
    antwoord = (wat) => (wat === 'GET /me/player/queue' ? { json: { queue: [...over, 'n1', 'n2'].map(item) } } : wat === 'GET /me/player' ? draait('n0', { context: { uri: 'spotify:album:x' }, device: { id: 'sonos', name: 'Keuken + 1', type: 'Speaker', is_restricted: true, is_active: true } }) : { status: 204 })
    lokaal.doe.mockImplementation((async (wat: string) => void (wat === 'volgende' && (over = over.slice(1)))) as never)
    await leg(plaat())
    await vi.waitFor(() => expect(currentToast.get()?.text).toBe('In de wachtrij van Spotify staan nog 2 nummers. Die gaan voor.'), 4000)
    currentToast.get()!.action!.run()
    await vi.waitFor(() => expect(lokaal.speel).toHaveBeenCalledTimes(2), 4000)
    expect(lokaal.doe.mock.calls.filter((c: unknown[]) => c[0] === 'volgende')).toHaveLength(2)
    expect(lokaal.speel).toHaveBeenLastCalledWith('spotify:album:x', 0)
    expect(speler.get().plaat!.bron.id).toBe('x')
  })
  it('herkent een nummer uit de wachtrij dat tussendoor komt', async () => {
    await leg(plaat())
    antwoord = (wat) => (wat.startsWith('GET /albums') ? { status: 404, json: {} } : draait('fav', { context: { uri: 'spotify:album:x' } }))
    await kijk()
    expect(currentToast.get()).toMatchObject({ text: 'fav komt uit de wachtrij van Spotify.', action: { label: 'Verder met album' } })
    antwoord = (wat) => (wat === 'GET /me/player/queue' ? { json: { queue: [] } } : { status: 204 })
    await slaWachtrijOver()
    expect(speler.get()).toMatchObject({ kant: 0, nr: 1 })
  })
  it('zet niets dubbel in de wachtrij van de Spotify-app', async () => {
    speler.set((nu) => ({ ...nu, apparaat: sonos }))
    const rij = (van: number): Plaat => ({ bron: { soort: 'favorieten', id: 'f', titel: 'F', onder: '' }, kanten: [reeks(6).slice(van)] })
    await leg(rij(0))
    await vi.waitFor(() => expect(lokaal.doe).toHaveBeenCalledTimes(5))
    await leg(rij(1))
    await new Promise((k) => setTimeout(k, 20))
    const erbij = lokaal.doe.mock.calls.map((c: unknown[]) => c[2])
    expect(erbij).toHaveLength(new Set(erbij).size)
  })
  it('laat de plaat liggen als een speaker niet zegt waar het nummer uit komt', async () => {
    await leg(plaat())
    antwoord = () => draait('n0')
    await kijk()
    await kijk()
    expect(speler.get().plaat!.bron.soort).toBe('album')
  })
  it('houdt een logboek bij zonder sleutels', async () => {
    await leg(losPlaat(nummer('lied')))
    await kijk()
    expect(logText()).toContain('lied')
    expect(logText()).toContain('/me/player/play')
    expect(logText()).not.toMatch(/Bearer|sleutel-1|R1/)
  })
  it('kijkt precies als een nummer afloopt', () => {
    const s = { ...speler.get(), plaat: losPlaat(nummer('a')), speelt: true, ms: 198_000, op: 1000 }
    expect(wachttijd(s, 1000)).toBe(2400)
    expect(wachttijd({ ...s, ms: 0 }, 1000)).toBe(5000)
    expect(wachttijd({ ...s, speelt: false })).toBe(12000)
  })
  it('herkent deze telefoon tussen de andere', () => {
    const d = (naam: string, soort = 'Smartphone') => ({ id: naam, naam, soort, actief: false, volume: 1, vast: false })
    expect(dezeTelefoon([d('Keuken', 'Speaker'), d('Ander'), d('Mijn telefoon')])?.naam).toBe('Mijn telefoon')
    expect(dezeTelefoon([d('Ander'), d('Nog een')])).toBeUndefined()
    expect(dezeTelefoon([d('Zomaar')])?.naam).toBe('Zomaar')
  })
})

// Als laatste: na een volle dag vraagt de app niets meer tot het weer mag
describe('drukte', () => {
  it('wacht even bij drukte en zegt het bij een volle dag', async () => {
    let n = 0
    antwoord = () => (n++ ? { json: { id: 'ik' } } : { status: 429, json: {}, kop: { 'Retry-After': '0' } })
    expect(await vraag('GET', '/me')).toEqual({ id: 'ik' })
    vi.useFakeTimers({ toFake: ['Date'] })
    antwoord = () => ({ status: 429, json: { error: { reason: 'QUOTA_EXCEEDED' } }, kop: { 'Retry-After': '7200' } })
    const fout = await vraag('GET', '/me').catch((f) => f)
    expect(uitleg(fout)).toContain('2 uur')
    const voor = vragen.length
    await expect(vraag('GET', '/me')).rejects.toThrow()
    expect(vragen).toHaveLength(voor)
    vi.setSystemTime(Date.now() + 7_300_000)
    antwoord = (wat) => ({ json: wat.includes('token') ? goed : { id: 'ik' } })
    expect(await vraag('GET', '/me')).toEqual({ id: 'ik' })
  })
})
