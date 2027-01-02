import { SpotifyFout } from './api'
import { isProef } from './inlog'

/**
 * Een Spotify van papier: verzonnen platen met getekende hoezen, voor werken aan het ontwerp en voor de kliktest.
 * Antwoordt in dezelfde vorm als de echte, zodat de rest van de app het verschil niet ziet.
 */
const cirkel = (x: number, y: number, r: number, f: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`
const vlak = (x: number, y: number, b: number, h: number, f: string) => `<path d="M${x} ${y}h${b}v${h}h${-b}Z" fill="${f}"/>`
const hoes = (binnen: string) => `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 100 100">${binnen}</svg>`)}`

const ONTDEK: [string, string, string, string, string, string, string][] = [
  ['o1', 'Schemerland', 'Wieke Dam', '2026', '#7A4E9C', '#E7DDF0', cirkel(50, 50, 30, '#7A4E9C') + cirkel(62, 42, 24, '#E7DDF0')],
  ['o2', 'Ruisvoorn', 'Kanaal Negen', '2026', '#2C6E63', '#D5E8E0', vlak(18, 20, 64, 8, '#2C6E63') + vlak(18, 38, 48, 8, '#2C6E63') + vlak(18, 56, 64, 8, '#2C6E63') + vlak(18, 74, 30, 8, '#2C6E63')],
  ['o3', 'Hotel Oost', 'Bar Lotus', '2026', '#B5472F', '#F4D9C6', vlak(20, 24, 60, 76, '#B5472F') + vlak(44, 64, 12, 36, '#F4D9C6')],
  ['o4', 'Tussen de regels', 'Suze Maan', '2026', '#33507F', '#E3E8F1', cirkel(30, 34, 12, '#33507F') + cirkel(70, 34, 12, '#33507F') + cirkel(30, 70, 12, '#33507F') + cirkel(70, 70, 12, '#C98A2B')],
  ['o5', 'Kunstlicht', 'Nora & De Nacht', '2026', '#C98A2B', '#1E1F27', cirkel(50, 40, 20, '#F0B84C') + vlak(46, 60, 8, 40, '#8A8D99')],
  ['o6', 'Rotonde', 'Derde Afslag', '2026', '#4A4F55', '#D9DCDD', cirkel(50, 50, 36, '#4A4F55') + cirkel(50, 50, 20, '#9DB77A')],
  ['o7', 'Vlinderslag', 'Zwembad Zuid', '2026', '#237C9E', '#BFE3EC', vlak(0, 24, 100, 6, '#237C9E') + vlak(0, 47, 100, 6, '#237C9E') + vlak(0, 70, 100, 6, '#237C9E') + cirkel(66, 37, 7, '#D9562F')],
  ['o8', 'Papieren maan', 'Lou Verbeek', '2026', '#8C7A3C', '#F2ECD6', cirkel(56, 44, 26, '#D9C67A') + vlak(0, 82, 100, 18, '#8C7A3C')],
  ['o9', 'Gordijn', 'Theater Leeg', '2026', '#8E2F46', '#EFD3D8', [8, 26, 44, 62, 80].map((x) => vlak(x, 0, 11, 100, '#8E2F46')).join('')],
  ['o10', 'Achterom', 'De Buurvrouw', '2026', '#566B3A', '#E5EBD6', vlak(12, 50, 76, 50, '#566B3A') + vlak(30, 30, 40, 20, '#C4693F')],
  ['o11', 'Ochtendmist', 'Stille Vaart', '2026', '#7C8A93', '#E9EEF0', vlak(0, 60, 100, 40, '#A9B8C0') + cirkel(50, 60, 18, '#7C8A93')],
  ['o12', 'Nachtbus 88', 'Halfacht', '2026', '#D9A521', '#23252E', vlak(10, 36, 80, 34, '#D9A521') + vlak(18, 42, 18, 14, '#23252E') + vlak(41, 42, 18, 14, '#23252E') + vlak(64, 42, 18, 14, '#23252E')],
  ['o13', 'Koperdraad', 'Anna Smit Trio', '1969', '#A65E2E', '#F0DFCF', cirkel(50, 50, 34, '#A65E2E') + cirkel(50, 50, 26, '#F0DFCF') + cirkel(50, 50, 18, '#A65E2E')],
  ['o14', 'Wolkenfabriek', 'De Gasten', '1973', '#4F7FA8', '#DCE9F2', cirkel(34, 52, 18, '#FFFFFF') + cirkel(56, 46, 22, '#FFFFFF') + vlak(0, 76, 100, 24, '#4F7FA8')],
  ['o15', 'Blauwe dinsdag', 'Otis Kramer', '1966', '#2A3F78', '#2A3F78', cirkel(50, 50, 24, '#C9D3EC')],
  ['o16', 'Dansles', 'Carla Roos', '1982', '#C23F7C', '#F7D7E5', vlak(20, 20, 26, 26, '#C23F7C') + vlak(54, 54, 26, 26, '#C23F7C') + cirkel(67, 33, 13, '#F2B33D')],
  ['o17', 'Zandweg', 'Familie Terp', '1977', '#9A7B45', '#EEE3CB', vlak(42, 0, 16, 100, '#9A7B45') + cirkel(24, 30, 10, '#6E8A4E') + cirkel(78, 58, 10, '#6E8A4E')],
  ['o18', 'Tweede stem', 'Koor Zonder Naam', '1991', '#3E4A52', '#D4DADC', [20, 40, 60, 80].map((x) => cirkel(x, 50, 8, '#3E4A52')).join('')],
  ['o19', 'Spiegelschrift', 'Ilse Kok', '1988', '#6A5AA6', '#E4E0F3', vlak(0, 0, 50, 100, '#6A5AA6') + cirkel(50, 50, 16, '#F2B33D')],
  ['o20', 'Kermis', 'Ronnie Draai', '1985', '#D0502F', '#FBE6B8', cirkel(50, 46, 30, '#D0502F') + cirkel(50, 46, 9, '#FBE6B8') + vlak(46, 70, 8, 30, '#3E4A52')],
  ['o21', 'Laatste kaartje', 'Perron Vier', '2026', '#2F7A57', '#D6EBDD', vlak(16, 32, 68, 36, '#2F7A57') + cirkel(16, 50, 7, '#D6EBDD') + cirkel(84, 50, 7, '#D6EBDD')],
  ['o22', 'Glasbak', 'Fles & Fles', '2026', '#3C8C7A', '#E2F0EA', vlak(26, 30, 14, 56, '#3C8C7A') + vlak(48, 42, 14, 44, '#C98A2B') + vlak(70, 24, 8, 62, '#8E2F46')],
]
const PLATEN = [
  { id: 'avond', t: 'Avondlicht', a: 'Noor Vesting', j: '2024', kl: '#C4512F', hoes: vlak(0, 0, 100, 100, '#EBC9A6') + cirkel(50, 58, 27, '#C4512F') + vlak(0, 58, 100, 42, '#2B3448'), n: 'Laatste tram 227|Balkon 198|Avondlicht 284|Kom je nog 212|Zout 251|Ramen open 236|De lange weg 318|Blauw uur 205|Slaap maar 264' },
  { id: 'zuid', t: 'Zuidwester', a: 'De Kade', j: '2019', kl: '#1F5D6B', hoes: vlak(0, 0, 100, 100, '#DDE6DF') + vlak(0, 36, 100, 20, '#8FB9BC') + vlak(0, 52, 100, 20, '#4C8B95') + vlak(0, 70, 100, 30, '#1F5D6B') + cirkel(74, 17, 6, '#D9782F'), n: 'Windkracht acht 243|Meeuwen 187|Zuidwester 262|Loods 6 221|Ankerplaats 254|Nat haar 196|Terug naar huis 301|Eb 178' },
  { id: 'kamer', t: 'Kamerplanten', a: 'Mila Oost', j: '2022', kl: '#3C6746', hoes: vlak(0, 0, 100, 100, '#F1E7D3') + cirkel(36, 46, 20, '#3C6746') + cirkel(64, 40, 18, '#6E9A62') + vlak(36, 78, 30, 22, '#C4693F'), n: 'Monstera 201|Water geven 176|Zijlicht 248|Stekje 159|Vensterbank 233|Nieuw blad 214|Te veel zon 189|Varen 272|Oktober binnen 246' },
  { id: 'nacht', t: 'Nachttrein', a: 'Ruis & Roet', j: '2017', kl: '#B98A22', hoes: vlak(0, 0, 100, 100, '#1C1E26') + [0, 28, 56, 84].map((x) => vlak(x, 40, 20, 20, '#E9B949')).join(''), n: 'Spoor 9 268|Tussenstop 224|Nachttrein 342|Grens 197|Slaapwagen 288|Basel, 04:10 316|Koffie 169|Ochtend 255' },
  { id: 'pinkster', t: 'Tweede Pinksterdag', a: 'Familie Bloem', j: '2021', kl: '#A8446A', hoes: vlak(0, 0, 100, 100, '#F0C4CC') + [[50, 30], [69, 44], [62, 66], [38, 66], [31, 44]].map(([x, y]) => cirkel(x!, y!, 15, '#A8446A')).join('') + cirkel(50, 50, 12, '#F3D36B'), n: 'Tuinstoelen 192|Tante Ria 218|Regenbui 173|Aardbeien 205|Lampionnen 229|Iedereen blijft 262|Afwas 184|Uitzwaaien 276' },
  { id: 'glas', t: 'Glas', a: 'Otto Lind', j: '2015', kl: '#4E6186', hoes: vlak(0, 0, 100, 100, '#E6E8EC') + cirkel(38, 50, 25, '#8FA2C4') + cirkel(62, 50, 25, '#4E6186'), n: 'Helder 312|Breekpunt 288|Ruit 346|Melkglas 331|Scherven 274|Doorzicht 358' },
  // Oude platen, voor de platenbak. Deze staan niet bij de albums, er is alleen een nummer van bewaard
  { id: 'zilver', t: 'Zilvermeer', a: 'Ans Kaars', j: '1971', kl: '#3F6C74', hoes: vlak(0, 0, 100, 100, '#D9E2DC') + cirkel(50, 36, 17, '#F4F1E4') + vlak(0, 52, 100, 48, '#3F6C74') + vlak(34, 58, 32, 2.4, '#F4F1E4') + vlak(38, 66, 24, 2, '#C9D8D2') + vlak(42, 74, 16, 1.6, '#9DB9B6'), n: 'Roeiboot 262|Lisdodde 204|Windstil 187|Overkant 275|Mistlicht 219|Thuiswaarts 306' },
  { id: 'motel', t: 'Motel Zeezicht', a: 'De Zonderlingen', j: '1978', kl: '#C0603A', hoes: vlak(0, 0, 100, 100, '#F1D9B5') + vlak(0, 62, 100, 10, '#E59A55') + vlak(0, 72, 100, 10, '#D27843') + vlak(0, 82, 100, 18, '#A94B2D') + vlak(22, 34, 56, 28, '#FBF3E3') + vlak(28, 42, 8, 12, '#A94B2D') + vlak(42, 42, 8, 12, '#E59A55') + vlak(56, 42, 8, 12, '#A94B2D') + vlak(20, 30, 60, 4, '#2F3E46'), n: 'Kamer 12 246|Sleutelhanger 193|Vrij uitzicht 228|Ontbijt tot tien 205|Neon uit 264|Uitchecken 177' },
  { id: 'rook', t: 'Rookpauze', a: 'Trio Van Laer', j: '1964', kl: '#2F4C8C', hoes: vlak(0, 0, 100, 100, '#2F4C8C') + vlak(12, 12, 24, 76, '#F2EFE6') + vlak(42, 12, 20, 76, '#8EA3D2') + vlak(68, 12, 20, 76, '#E0B13C') + cirkel(24, 30, 7, '#2F4C8C') + cirkel(52, 50, 6, '#F2EFE6') + cirkel(78, 70, 6, '#2F4C8C'), n: 'Kleine zaal 418|Blauw in drieën 297|Laatste ronde 386|Garderobe 254|Van Laer loopt 433' },
  { id: 'neon', t: 'Neonregen', a: 'Kassa 4', j: '1984', kl: '#B23A6C', hoes: vlak(0, 0, 100, 100, '#1D1B33') + vlak(14, 22, 12, 56, '#E4508A') + vlak(44, 22, 12, 56, '#57C6C9') + vlak(74, 22, 12, 56, '#F2C84B') + vlak(0, 84, 100, 1.6, '#E4508A'), n: 'Wachttoon 234|Bandje twee 206|Koplampen 283|Regenjas 212|Aftiteling 301' },
  { id: 'grijs', t: 'Grijs gebied', a: 'Halte Noord', j: '1993', kl: '#55605A', hoes: vlak(0, 0, 100, 100, '#C6CBC6') + vlak(0, 0, 100, 46, '#9BA39D') + vlak(16, 20, 12, 66, '#3A423D') + vlak(36, 32, 18, 54, '#59645D') + vlak(62, 12, 10, 74, '#3A423D') + vlak(78, 44, 14, 42, '#59645D') + vlak(0, 86, 100, 14, '#E5E8E4'), n: 'Beton 243|Trappenhuis 198|Lijn 7 265|Galerij 231|Parkeerdek 276|Ochtendploeg 344' },
  // Voor de pagina Ontdek: staat nergens in je bibliotheek
  ...ONTDEK.map(([id, t, a, j, kl, grond, vorm]) => ({ id, t, a, j, kl, hoes: vlak(0, 0, 100, 100, grond) + vorm, n: 'Begin 201|Midden 244|Overgang 187|Draai 262|Slot 305' })),
].map((p) => ({ ...p, hoes: hoes(p.hoes) }))
export const NEPKLEUR: Record<string, string> = Object.fromEntries(PLATEN.map((p) => [p.hoes, p.kl]))

/* eslint-disable @typescript-eslint/no-explicit-any -- rauwe antwoorden */
const beelden = (url: string) => [{ url, width: 640, height: 640 }]
const artiestVan = (p: (typeof PLATEN)[number]) => ({ id: `art-${p.id}`, name: p.a, uri: `spotify:artist:art-${p.id}` })
const albumVan = (p: (typeof PLATEN)[number]) => ({ id: p.id, uri: `spotify:album:${p.id}`, name: p.t, artists: [artiestVan(p)], release_date: `${p.j}-03-01`, images: beelden(p.hoes), album_type: 'album', total_tracks: p.n.split('|').length })
const NUMMERS: any[] = PLATEN.flatMap((p) =>
  p.n.split('|').map((regel, i) => {
    const [, naam, sec] = /^(.*) (\d+)$/.exec(regel)!
    return { type: 'track', id: `${p.id}-${i}`, uri: `spotify:track:${p.id}-${i}`, name: naam, duration_ms: Number(sec) * 1000, artists: [artiestVan(p)], album: albumVan(p), disc_number: 1 }
  }),
)
const OUD = ['zilver', 'motel', 'rook', 'neon', 'grijs', ...ONTDEK.map(([id]) => id)]
const GEWOON = NUMMERS.filter((n) => !OUD.includes(n.album.id))
const kies = (n: number, van: number, stap: number) => Array.from({ length: n }, (_, i) => GEWOON[(van + i * stap) % GEWOON.length])
const vanOud = NUMMERS.filter((n) => OUD.slice(0, 5).includes(n.album.id) && n.id.endsWith('-0'))
const kleurLijst: [string, string, any[], string][] = [
  ['zondag', 'Zondagochtend', kies(12, 19, 13), vlak(0, 0, 100, 100, '#F3E3BE') + cirkel(50, 100, 44, '#DDA33A')],
  ['auto', 'In de auto', kies(14, 8, 17), vlak(0, 0, 100, 100, '#3B4A57') + vlak(46, 30, 8, 70, '#8D9AA5')],
  ['koken', 'Koken', kies(9, 31, 15), vlak(0, 0, 100, 100, '#E9D5CB') + cirkel(50, 50, 30, '#A63D29') + cirkel(50, 50, 21, '#E9D5CB')],
]
let lijsten = kleurLijst.map(([id, name, tracks, h]) => ({ id, name, tracks, images: beelden(hoes(h)), v: 1 }))
let favorieten = [...kies(18, 2, 11), ...vanOud]
let albums = PLATEN.filter((p) => !OUD.includes(p.id)).map(albumVan)
const bewaardIn = (id: string) => `${2014 + (PLATEN.findIndex((p) => p.id === id) % 9)}-05-01T10:00:00Z`
const lijstVan = (l: (typeof lijsten)[number]) => ({ id: l.id, uri: `spotify:playlist:${l.id}`, name: l.name, images: l.images, owner: { id: 'ik', display_name: 'Ik' }, snapshot_id: `${l.v}`, items: { total: l.tracks.length } })

const speler = { uit: null as string | null, rij: [] as any[], i: 0, erbij: [] as any[], nu: null as any, ms: 0, op: 0, speelt: false, door: false, herhaal: 'off', waar: 'tel', volume: 45 }
const TOESTELLEN = [['tel', 'Deze telefoon', 'Smartphone'], ['woon', 'Woonkamer', 'Speaker'], ['keuken', 'Keuken', 'Speaker'], ['tv', 'Televisie', 'TV']]
const toestel = ([id, name, type]: string[]) => ({ id, name, type, is_active: id === speler.waar, volume_percent: speler.volume, supports_volume: true, is_restricted: id === 'keuken' })
const blad = (items: any[], q: URLSearchParams) => {
  const [van, n] = [Number(q.get('offset') ?? 0), Number(q.get('limit') ?? 20)]
  return { items: items.slice(van, van + n), total: items.length, next: van + n < items.length ? 'meer' : null }
}

function zetOp(i: number, ms = 0) {
  Object.assign(speler, { i, nu: speler.rij[i], ms, op: Date.now(), speelt: true })
}
function loop() {
  while (speler.speelt && speler.nu) {
    const over = speler.ms + Date.now() - speler.op - speler.nu.duration_ms
    if (over < 0) return
    if (speler.herhaal === 'track') Object.assign(speler, { ms: 0, op: Date.now() })
    else verder()
  }
}
function verder() {
  const erbij = speler.erbij.shift()
  if (erbij) return Object.assign(speler, { nu: erbij, ms: 0, op: Date.now() })
  if (speler.i + 1 < speler.rij.length) return zetOp(speler.i + 1)
  zetOp(0)
  speler.speelt = false
}

/** Zo traag als de echte Spotify: na een opdracht meldt hij nog even de oude stand. */
let traag = 0
let achter = { tot: 0, stand: null as any }
const standNu = () =>
  speler.nu && { item: speler.nu, context: speler.uit ? { uri: speler.uit } : null, progress_ms: speler.ms + (speler.speelt ? Date.now() - speler.op : 0), is_playing: speler.speelt, shuffle_state: speler.door, repeat_state: speler.herhaal, device: toestel(TOESTELLEN.find((t) => t[0] === speler.waar)!) }

export async function nepHaal(methode: string, adres: string, lijf?: any): Promise<any> {
  await new Promise((k) => setTimeout(k, 60))
  loop()
  const [pad = '', vraag = ''] = adres.split('?')
  const q = new URLSearchParams(vraag)
  const [, a, b, c] = pad.split('/')
  const wat = `${methode} ${pad}`
  if (wat === 'GET /me') return { id: 'ik' }
  if (wat === 'GET /me/playlists') return blad(lijsten.map(lijstVan), q)
  if (wat === 'GET /me/albums') return blad(albums.map((album) => ({ added_at: bewaardIn(album.id), album })), q)
  if (wat === 'GET /me/tracks') return blad(favorieten.map((track) => ({ track })), q)
  if (wat === 'GET /me/following') return { artists: { items: [] } }
  if (pad === '/me/library') {
    const uri = q.get('uris')!
    const erin = methode === 'PUT'
    const nummer = NUMMERS.find((n) => n.uri === uri)
    if (nummer) favorieten = [...(erin ? [nummer] : []), ...favorieten.filter((n) => n !== nummer)]
    const plaat = PLATEN.map(albumVan).find((p) => p.uri === uri)
    if (plaat) albums = [...(erin ? [plaat] : []), ...albums.filter((p) => p.uri !== uri)]
    return null
  }
  if (wat === 'POST /me/playlists') {
    const nieuw = { id: `nieuw-${lijsten.length}`, name: lijf.name, tracks: [], images: [], v: 1 }
    lijsten = [nieuw, ...lijsten]
    return lijstVan(nieuw)
  }
  if (a === 'playlists') {
    const l = lijsten.find((x) => x.id === b)
    if (!l) throw new SpotifyFout(404, null)
    if (c !== 'items') return lijstVan(l)
    if (methode === 'GET') return blad(l.tracks.map((item) => ({ item })), q)
    l.v++
    l.tracks = methode === 'POST' ? [...l.tracks, ...lijf.uris.map((u: string) => NUMMERS.find((n) => n.uri === u))] : l.tracks.filter((n) => !lijf.items.some((x: any) => x.uri === n.uri))
    return { snapshot_id: `${l.v}` }
  }
  if (a === 'albums') {
    const p = PLATEN.find((x) => x.id === b)
    if (!p) throw new SpotifyFout(404, null)
    return { ...albumVan(p), tracks: { items: NUMMERS.filter((n) => n.album.id === b).map(({ album: _, ...n }) => n), next: null } }
  }
  if (a === 'artists') {
    const p = PLATEN.find((x) => `art-${x.id}` === b)!
    return c === 'albums' ? blad([albumVan(p)], q) : artiestVan(p)
  }
  const veld = a === 'search' && /album:(.*?)(?: artist:(.*))?$/.exec(q.get('q')!)
  if (veld) return { albums: { items: PLATEN.filter((p) => p.t === veld[1]).map(albumVan) } }
  if (a === 'search') {
    const z = q.get('q')!.toLowerCase()
    const past = (...x: string[]) => x.some((t) => t.toLowerCase().includes(z))
    return { artists: { items: PLATEN.filter((p) => past(p.a)).map(artiestVan) }, tracks: { items: NUMMERS.filter((n) => past(n.name, n.artists[0].name)).slice(0, 6) }, albums: { items: PLATEN.filter((p) => past(p.t, p.a)).map(albumVan) }, playlists: { items: lijsten.filter((l) => past(l.name)).map(lijstVan) } }
  }
  if (wat === 'GET /me/player') return Date.now() < achter.tot ? achter.stand : standNu()
  if (traag && methode !== 'GET' && a === 'me' && b === 'player') achter = { tot: Date.now() + traag, stand: Date.now() < achter.tot ? achter.stand : standNu() }
  if (wat === 'GET /me/player/devices') return { devices: TOESTELLEN.map(toestel) }
  // Zo doet een Sonos het ook: meekijken mag, bedienen alleen vanuit de Spotify-app
  const doel = q.get('device_id') ?? lijf?.device_ids?.[0] ?? speler.waar
  if (methode !== 'GET' && doel === 'keuken') throw new SpotifyFout(403, 'DEVICE_NOT_CONTROLLABLE')
  if (wat === 'PUT /me/player') {
    speler.waar = lijf.device_ids[0]
    return null
  }
  if (wat === 'GET /me/player/queue') return { queue: [...speler.erbij, ...speler.rij.slice(speler.i + 1)].slice(0, 20) }
  if (wat === 'POST /me/player/queue') return speler.erbij.push(NUMMERS.find((n) => n.uri === q.get('uri'))) && null
  const stil = () => Object.assign(speler, { ms: speler.ms + (speler.speelt ? Date.now() - speler.op : 0), op: Date.now() })
  if (wat === 'PUT /me/player/play') {
    if (!lijf?.context_uri && !lijf?.uris) {
      Object.assign(speler, { op: Date.now(), speelt: true })
      return null
    }
    const [, soort, id] = (lijf.context_uri ?? '').split(':')
    speler.uit = lijf.context_uri ?? null
    speler.rij = soort === 'album' ? NUMMERS.filter((n) => n.album.id === id) : soort === 'playlist' ? lijsten.find((l) => l.id === id)!.tracks : soort === 'user' ? favorieten : lijf.uris.map((u: string) => NUMMERS.find((n) => n.uri === u))
    zetOp(lijf.offset?.position ?? Math.max(0, speler.rij.findIndex((n) => n.uri === lijf.offset?.uri)), lijf.position_ms)
  }
  if (wat === 'PUT /me/player/pause') Object.assign(stil(), { speelt: false })
  if (wat === 'PUT /me/player/seek') Object.assign(speler, { ms: Number(q.get('position_ms')), op: Date.now() })
  if (wat === 'POST /me/player/next') verder()
  if (wat === 'POST /me/player/previous') zetOp(Math.max(0, speler.i - 1))
  if (wat === 'PUT /me/player/shuffle') speler.door = q.get('state') === 'true'
  if (wat === 'PUT /me/player/repeat') speler.herhaal = q.get('state')!
  if (wat === 'PUT /me/player/volume') speler.volume = Number(q.get('volume_percent'))
  return null
}

/** De muzieksites van papier, in dezelfde vorm als hun echte feeds. Elke site kent een ander deel, en na `nepEditie` zijn er nieuwe stukken. */
let editie = 0
export async function nepFeed(url: string) {
  await new Promise((k) => setTimeout(k, 80))
  if (url.includes('wikipedia')) {
    // Van een album is er geen artikel, zodat ook de zoeklink te zien is
    const p = ONTDEK.find(([, t]) => t !== 'Wolkenfabriek' && decodeURIComponent(url).includes(t))
    return JSON.stringify({ query: { pages: p ? { 1: { title: p[1], description: `${p[3]} studio album by ${p[2]}`, fullurl: `https://en.wikipedia.org/wiki/${encodeURIComponent(p[1])}` } } : {} } })
  }
  const nieuw = ONTDEK.filter(([, , , j]) => j === '2026')
  const [v3, pf, sg, tq] = [nieuw.slice(0, 5), nieuw.slice(3, 8), nieuw.slice(7, 11), editie ? nieuw.slice(11) : nieuw.slice(11, 12)]
  const oud = ONTDEK.filter(([, , , j]) => j !== '2026').slice(0, 6 + editie * 2)
  const stuk = (kop: string, i: number, soorten: string[], tekst = '') => `<item><title>${kop.replaceAll('&', '&amp;')}</title><link>https://voorbeeld.nl/${encodeURIComponent(kop)}</link><description>${tekst}</description><pubDate>${new Date(Date.now() - i * 86_400_000).toUTCString()}</pubDate>${soorten.map((s) => `<category><![CDATA[${s}]]></category>`).join('')}</item>`
  if (url.includes('3voor12')) return v3.map(([, t, a], i) => stuk(`Album van de Dag: ${a} - ${t}`, i, ['Album van de dag'], i === 2 ? 'Voor wie met Noor Vesting opgroeide.' : '')).join('')
  if (url.includes('pitchfork')) return pf.map(([, t, a], i) => stuk(`${a}: ${t}`, i, ['Albums'], i === 4 ? 'Met een gastrol van Ruis &amp; Roet.' : '')).join('')
  if (url.includes('album-of-the-week')) return sg.map(([, t, a], i) => stuk(`Album Of The Week: ${a} ${t}`, i * 7, ['Album Of The Week', a, ...(i === 1 ? ['Otto Lind'] : [])])).join('')
  if (url.includes('quietus')) return tq.map(([, t, a], i) => stuk(`${a} – ${t}`, i, ['Reviews'])).join('') + oud.map(([, t, a], i) => stuk(`${t} by ${a} at 50`, i, ['Anniversary'])).join('')
  throw new Error('404')
}

/** De Spotify-app op de telefoon, die wel alles mag. */
async function viaApp<T>(doe: () => Promise<T>) {
  const waar = speler.waar
  speler.waar = 'tel'
  try {
    return await doe()
  } finally {
    if (speler.waar === 'tel') speler.waar = waar
  }
}
export const nepSpeel = async (uri: string, position: number) => void (await viaApp(() => nepHaal('PUT', '/me/player/play', uri.includes(':track:') ? { uris: [uri] } : { context_uri: uri, offset: { position } })))
export async function nepHier(wat: string, waarde: number, uri: string) {
  if (wat === 'hier') return void (speler.waar = 'tel')
  const [methode, pad] = {
    hervat: ['PUT', 'play'],
    pauze: ['PUT', 'pause'],
    volgende: ['POST', 'next'],
    vorige: ['POST', 'previous'],
    spoel: ['PUT', `seek?position_ms=${waarde}`],
    hussel: ['PUT', `shuffle?state=${waarde > 0}`],
    herhaal: ['PUT', `repeat?state=${waarde > 0 ? 'track' : 'off'}`],
    volume: ['PUT', `volume?volume_percent=${waarde}`],
    erbij: ['POST', `queue?uri=${encodeURIComponent(uri)}`],
  }[wat]!
  await viaApp(() => nepHaal(methode!, `/me/player/${pad}`))
}
/** Voor de kliktest: alsof iemand in de Spotify-app een andere speaker koos. */
if (isProef) Object.assign(globalThis, { nepWaar: (id: string) => void (speler.waar = id), nepTraag: (ms: number) => void (traag = ms), nepEditie: () => void editie++, nepErbij: (n: number) => void speler.erbij.push(...favorieten.slice(0, n)) })
