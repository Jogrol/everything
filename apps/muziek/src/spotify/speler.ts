import { createStore, useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import Constants from 'expo-constants'
import { Linking } from 'react-native'
import { albumKanten, lijstKanten, zoekPlek } from '../muziek/kanten'
import { SpotifyFout, uitleg, vraag } from './api'
import { FAVORIETEN, favorieten, haalAlbum, haalLijst } from './bieb'
import { lokaal, type Opdracht } from './lokaal'
import { naarApparaat, naarNummer, naarStand, type Apparaat, type Nummer, type Stand } from './vormen'

/** Waar de plaat vandaan komt. `los` is een enkel nummer, als single. */
export interface Bron {
  soort: 'album' | 'lijst' | 'favorieten' | 'los'
  id: string
  titel: string
  onder: string
}
export interface Plaat {
  bron: Bron
  kanten: Nummer[][]
}
export interface Speler {
  plaat: Plaat | null
  kant: number
  nr: number
  /** Het nummer stond op `ms` toen de klok `op` was. */
  ms: number
  op: number
  speelt: boolean
  door: boolean
  herhaal: boolean
  apparaat: Apparaat | null
  /** Telt op bij elke nieuwe plaat die je zelf opzet, zodat de draaitafel hem uit de hoes haalt. */
  opgezet: number
}
const LEEG: Speler = { plaat: null, kant: 0, nr: 0, ms: 0, op: 0, speelt: false, door: false, herhaal: false, apparaat: null, opgezet: 0 }
export const speler = createStore<Speler>(LEEG)
export const useSpeler = () => useStore(speler)
const zet = (deel: Partial<Speler>) => speler.set((nu) => ({ ...nu, ...deel }))

export const nummerNu = (s: Speler) => s.plaat?.kanten[s.kant]?.[s.nr] ?? null
export function plekNu(s: Speler, nu = Date.now()) {
  const duur = nummerNu(s)?.duur ?? 0
  return Math.min(duur, s.speelt ? s.ms + nu - s.op : s.ms)
}
const adres = (b: Bron) => (b.soort === 'album' ? `spotify:album:${b.id}` : b.soort === 'lijst' ? `spotify:playlist:${b.id}` : null)
const plat = (p: Plaat) => p.kanten.flat()

// ---- platen maken

export async function albumPlaat(id: string): Promise<Plaat> {
  const { album, nummers } = await haalAlbum(id)
  return { bron: { soort: 'album', id, titel: album.titel, onder: album.artiest }, kanten: albumKanten(nummers) }
}
export async function lijstPlaat(id: string): Promise<Plaat> {
  const { lijst, nummers } = await haalLijst(id)
  return { bron: { soort: 'lijst', id, titel: lijst.titel, onder: 'Afspeellijst' }, kanten: lijstKanten(nummers) }
}
/** Spotify kent je favorieten niet als lijst om af te spelen; daarom geven we zelf de nummers door, vanaf waar je begint. */
const MAX_LOS = 100
export function favorietenPlaat(vanaf = 0): Plaat {
  return { bron: { soort: 'favorieten', id: FAVORIETEN, titel: 'Favoriete nummers', onder: 'Afspeellijst' }, kanten: lijstKanten((favorieten.get() ?? []).filter((n) => n.speelbaar).slice(vanaf, vanaf + MAX_LOS)) }
}
export const losPlaat = (n: Nummer): Plaat => ({ bron: { soort: 'los', id: n.uri, titel: n.titel, onder: n.artiest }, kanten: [[n]] })

// ---- opdrachten

/** Telt opdrachten, zodat een antwoord van voor de laatste tik niet terugdraait wat je net deed. */
let opdracht = 0
let straks: ReturnType<typeof setTimeout> | undefined
const slaap = (ms: number) => new Promise((klaar) => setTimeout(klaar, ms))

function kijkOver(ms: number) {
  clearTimeout(straks)
  straks = setTimeout(() => void kijk(), ms)
}

async function opdrachtAan(doe: () => Promise<unknown>, nieuw: Partial<Speler> = {}) {
  const oud = speler.get()
  const mijn = ++opdracht
  zet(nieuw)
  try {
    await doe()
    if (mijn === opdracht) kijkOver(900)
    return true
  } catch (fout) {
    if (mijn === opdracht) {
      speler.set(oud)
      kijkOver(900)
      if (!(fout instanceof Gemeld)) toast(uitleg(fout))
    }
    return false
  }
}
/** Deze fout is al aan jou verteld. */
class Gemeld extends Error {}

interface Opzet {
  context_uri?: string
  uris?: string[]
  offset?: { position: number } | { uri: string }
  position_ms?: number
}

/** Een speaker als Sonos neemt via het web niets aan. De Spotify-app op deze telefoon mag hem wel bedienen. */
const weigert = (fout: unknown) => fout instanceof SpotifyFout && fout.status === 403 && fout.reden !== 'PREMIUM_REQUIRED'

async function ofViaApp(web: () => Promise<unknown>, app: () => Promise<unknown>) {
  if (!speler.get().apparaat?.vast) {
    try {
      return await web()
    } catch (fout) {
      if (!weigert(fout)) throw fout
    }
  }
  await maakVast()
  try {
    // De Spotify-app antwoordt soms niet; dan niet eeuwig wachten
    return await Promise.race([app(), slaap(8000).then(() => Promise.reject(new Error('stil')))])
  } catch {
    toast(`${speler.get().apparaat?.naam ?? 'Deze speaker'} luistert niet naar deze app.`, { label: 'Speel hier', run: () => void speelHier(true) }, 8000)
    throw new Gemeld()
  }
}
const bedien = (methode: 'PUT' | 'POST', pad: string, velden: Record<string, string | number | boolean>, wat: Opdracht, waarde = 0, uri = '') =>
  ofViaApp(
    () => vraag(methode, `/me/player/${pad}`, velden),
    () => lokaal.doe(wat, waarde, uri),
  )

/** De Spotify-app kent geen losse rij nummers: het eerste speelt, de rest gaat in de wachtrij. */
const MAX_RIJ = 30
async function speelViaApp(wat: Opzet) {
  const plek = wat.offset && 'position' in wat.offset ? wat.offset.position : 0
  if (wat.context_uri) await lokaal.speel(wat.context_uri, plek)
  else if (wat.uris?.[plek]) {
    await lokaal.speel(wat.uris[plek]!, 0)
    void (async () => {
      const mijn = opdracht
      for (const uri of wat.uris!.slice(plek + 1, plek + 1 + MAX_RIJ)) {
        if (mijn !== opdracht) return
        await lokaal.doe('erbij', 0, uri)
      }
    })().catch(() => {})
  }
  if (wat.position_ms) await lokaal.doe('spoel', wat.position_ms)
}

async function speelAf(wat: Opzet) {
  const op = speler.get().apparaat?.id ?? undefined
  try {
    return await ofViaApp(
      () => vraag('PUT', '/me/player/play', { device_id: op }, wat),
      () => speelViaApp(wat),
    )
  } catch (fout) {
    if (!(fout instanceof SpotifyFout) || fout.status !== 404) throw fout
  }
  // Nergens staat Spotify aan: maak de app op deze telefoon wakker
  await maakWakker(wat)
}

const openSpotify = () => void Linking.openURL('spotify:').catch(() => Linking.openURL('https://open.spotify.com'))

/** Verbindt met de Spotify-app op deze telefoon, en zegt het als dat niet kan. */
async function maakVast() {
  if (!lokaal.geinstalleerd()) {
    toast('Zet de Spotify-app op deze telefoon, die speelt de muziek.', { label: 'Haal op', run: () => void Linking.openURL('https://play.google.com/store/apps/details?id=com.spotify.music') }, 8000)
    throw new Gemeld()
  }
  try {
    await lokaal.verbind()
  } catch (fout) {
    const niet = (fout as { code?: string }).code === 'NietIngelogd'
    toast(niet ? 'Log eerst in bij de Spotify-app.' : 'De Spotify-app reageert niet. Open hem een keer.', { label: 'Open Spotify', run: openSpotify }, 8000)
    throw new Gemeld()
  }
}

/** Een net gewekte Spotify-app staat pas na even in de lijst. */
async function wachtOpTelefoon() {
  for (let i = 0; i < 6; i++) {
    const hier = dezeTelefoon(await apparaten())
    if (hier?.id) return hier
    await slaap(600)
  }
}

async function maakWakker(wat: Opzet) {
  await maakVast()
  const hier = await wachtOpTelefoon()
  if (!hier) return speelViaApp(wat)
  zet({ apparaat: hier })
  return vraag('PUT', '/me/player/play', { device_id: hier.id! }, wat)
}

/** Haalt de muziek van een speaker naar deze telefoon. */
export const speelHier = (speel = speler.get().speelt) =>
  opdrachtAan(async () => {
    await maakVast()
    const hier = await wachtOpTelefoon()
    try {
      if (hier) return await vraag('PUT', '/me/player', {}, { device_ids: [hier.id], play: speel })
    } catch (fout) {
      if (!weigert(fout)) throw fout
    }
    await lokaal.doe('hier')
    if (speel) await lokaal.doe('hervat')
  })

/** Spotify zegt niet welk toestel dit is; de naam klopt meestal, anders de enige telefoon. */
export function dezeTelefoon(lijst: Apparaat[], naam: string | null | undefined = Constants.deviceName) {
  const telefoons = lijst.filter((d) => d.soort.toLowerCase() === 'smartphone')
  return telefoons.find((d) => d.naam === naam) ?? (telefoons.length === 1 ? telefoons[0] : undefined)
}

export async function apparaten(): Promise<Apparaat[]> {
  const r = await vraag('GET', '/me/player/devices')
  return (r?.devices ?? []).filter((d: { is_restricted?: boolean }) => !d.is_restricted).map(naarApparaat)
}

function opzetVan(p: Plaat, kant: number, nr: number, ms = 0): Opzet {
  const n = p.kanten[kant]![nr]!
  const context = adres(p.bron)
  if (!context) {
    const alle = plat(p)
    return { uris: alle.map((x) => x.uri), offset: { position: alle.indexOf(n) }, position_ms: ms }
  }
  return { context_uri: context, offset: n.plek === undefined ? { uri: n.uri } : { position: n.plek }, position_ms: ms }
}

/** Legt een plaat op en speelt hem vanaf dit nummer. */
export function leg(plaat: Plaat, kant = 0, nr = 0, hussel = false) {
  if (!plaat.kanten[kant]?.[nr]) return Promise.resolve(false)
  const nu = speler.get()
  return opdrachtAan(
    async () => {
      await speelAf(opzetVan(plaat, kant, nr))
      if (nu.door !== hussel) await bedien('PUT', 'shuffle', { state: hussel }, 'hussel', +hussel)
    },
    { plaat, kant, nr, ms: 0, op: Date.now(), speelt: true, door: hussel, opgezet: nu.opgezet + 1 },
  )
}

export function legDoorElkaar(plaat: Plaat) {
  const kant = Math.floor(Math.random() * plaat.kanten.length)
  return leg(plaat, kant, Math.floor(Math.random() * (plaat.kanten[kant]?.length ?? 1)), true)
}

/** Zet de naald ergens anders op dezelfde plaat. */
export function naar(kant: number, nr: number, ms = 0) {
  const nu = speler.get()
  if (!nu.plaat?.kanten[kant]?.[nr]) return Promise.resolve(false)
  const plek = { kant, nr, ms, op: Date.now(), speelt: true }
  if (kant === nu.kant && nr === nu.nr && nu.speelt) return opdrachtAan(() => bedien('PUT', 'seek', { position_ms: Math.round(ms) }, 'spoel', Math.round(ms)), plek)
  return opdrachtAan(() => speelAf(opzetVan(nu.plaat!, kant, nr, Math.round(ms))), plek)
}

export function wissel() {
  const nu = speler.get()
  if (!nu.plaat) return Promise.resolve(false)
  const ms = plekNu(nu)
  if (nu.speelt) return opdrachtAan(() => bedien('PUT', 'pause', {}, 'pauze'), { speelt: false, ms, op: Date.now() })
  return opdrachtAan(
    async () => {
      try {
        await bedien('PUT', 'play', {}, 'hervat')
      } catch (fout) {
        // Na een tijdje stilte is Spotify de draad kwijt; dan zetten we de plaat opnieuw op
        if (!(fout instanceof SpotifyFout) || fout.status !== 404) throw fout
        await speelAf(opzetVan(nu.plaat!, nu.kant, nu.nr, Math.round(ms)))
      }
    },
    { speelt: true, ms, op: Date.now() },
  )
}

/** Het nummer dat er op de plaat na komt. Door elkaar weet alleen Spotify dat. */
export function buur(s: Speler, stap: 1 | -1) {
  if (!s.plaat || s.door) return null
  const { kanten } = s.plaat
  if (stap === 1) return s.nr + 1 < kanten[s.kant]!.length ? { kant: s.kant, nr: s.nr + 1 } : kanten[s.kant + 1] ? { kant: s.kant + 1, nr: 0 } : null
  return s.nr > 0 ? { kant: s.kant, nr: s.nr - 1 } : s.kant > 0 ? { kant: s.kant - 1, nr: kanten[s.kant - 1]!.length - 1 } : null
}

export function volgende() {
  const plek = buur(speler.get(), 1)
  return opdrachtAan(() => bedien('POST', 'next', {}, 'volgende'), plek ? { ...plek, ms: 0, op: Date.now() } : {})
}
export function vorige() {
  const nu = speler.get()
  const plek = buur(nu, -1)
  if (plekNu(nu) > 4000 || (!plek && !nu.door)) return opdrachtAan(() => bedien('PUT', 'seek', { position_ms: 0 }, 'spoel'), { ms: 0, op: Date.now() })
  return opdrachtAan(() => bedien('POST', 'previous', {}, 'vorige'), plek ? { ...plek, ms: 0, op: Date.now() } : {})
}

export const zetDoor = (door: boolean) => opdrachtAan(() => bedien('PUT', 'shuffle', { state: door }, 'hussel', +door), { door })
export const zetHerhaal = (herhaal: boolean) => opdrachtAan(() => bedien('PUT', 'repeat', { state: herhaal ? 'track' : 'off' }, 'herhaal', +herhaal), { herhaal })
export const speelHierna = (n: Nummer) => opdrachtAan(() => bedien('POST', 'queue', { uri: n.uri }, 'erbij', 0, n.uri))
export const zetVolume = (v: number) => {
  const a = speler.get().apparaat
  return opdrachtAan(() => bedien('PUT', 'volume', { volume_percent: Math.round(v) }, 'volume', Math.round(v)), { apparaat: a && { ...a, volume: v } })
}
export const speelOp = (a: Apparaat) => opdrachtAan(() => vraag('PUT', '/me/player', {}, { device_ids: [a.id], play: speler.get().speelt }), { apparaat: a })

export async function wachtrij(): Promise<Nummer[]> {
  const r = await vraag('GET', '/me/player/queue')
  return (r?.queue ?? []).flatMap((t: unknown) => naarNummer(t) ?? [])
}
/** Springt naar een nummer uit de wachtrij. Staat het niet op de plaat, dan zetten we door tot het er is. */
export function springNaar(n: Nummer, hoeveelste: number) {
  const s = speler.get()
  const plek = s.plaat && zoekPlek(s.plaat.kanten, n.uri, { kant: s.kant, nr: s.nr + 1 })
  if (plek) return naar(plek.kant, plek.nr)
  return opdrachtAan(async () => {
    for (let i = 0; i <= hoeveelste; i++) await bedien('POST', 'next', {}, 'volgende')
  })
}

// ---- meekijken met wat Spotify doet

/** Bij welke plaat hoort wat er nu speelt? */
async function plaatBij(stand: Stand, nu: Plaat | null): Promise<Plaat> {
  const n = stand.nummer!
  const [, soort, id] = stand.uit?.split(':') ?? []
  if (nu && adres(nu.bron) === stand.uit && stand.uit && zoekPlek(nu.kanten, n.uri)) return nu
  if (nu && !adres(nu.bron) && soort !== 'album' && soort !== 'playlist' && zoekPlek(nu.kanten, n.uri)) return nu
  try {
    const plaat = soort === 'album' && id ? await albumPlaat(id) : soort === 'playlist' && id ? await lijstPlaat(id) : null
    if (plaat && zoekPlek(plaat.kanten, n.uri)) return plaat
  } catch (fout) {
    // Lijsten van Spotify zelf mag een app niet inzien; het nummer draait dan als single
    if (!(fout instanceof SpotifyFout)) throw fout
  }
  return nu?.bron.id === n.uri ? nu : losPlaat(n)
}

/** Vraagt Spotify wat er speelt en legt dat op de draaitafel. */
export async function kijk() {
  const mijn = opdracht
  const toen = Date.now()
  try {
    const r = await vraag('GET', '/me/player')
    const nu = Date.now()
    const stand = naarStand(r)
    const voor = speler.get()
    if (!stand.nummer) {
      // Niets meer actief, of een podcast: laat de plaat liggen, maar stil
      if (mijn === opdracht && voor.speelt) zet({ speelt: false, ms: plekNu(voor), op: nu })
      return
    }
    const plaat = await plaatBij(stand, voor.plaat)
    if (mijn !== opdracht) return
    const plek = zoekPlek(plaat.kanten, stand.nummer.uri, plaat === voor.plaat ? { kant: voor.kant, nr: voor.nr } : undefined) ?? { kant: 0, nr: 0 }
    const anders = !!voor.plaat && plaat.bron.id !== voor.plaat.bron.id
    // Het antwoord was even onderweg; reken met het midden van de reis
    const ms = stand.ms + (stand.speelt ? (nu - toen) / 2 : 0)
    zet({ plaat, ...plek, ms, op: nu, speelt: stand.speelt, door: stand.door, herhaal: stand.herhaal === 'track', apparaat: stand.apparaat ?? voor.apparaat })
    if (anders && plaat.bron.soort !== 'los' && voor.plaat!.bron.soort !== 'los') {
      toast(`${plaat.bron.titel} is opgezet`, { label: 'Zet terug', run: () => void leg(voor.plaat!, voor.kant, voor.nr).then((ok) => ok && naar(voor.kant, voor.nr, plekNu(voor, toen))) }, 7000)
    }
  } catch {
    // Geen verbinding: de plaat blijft liggen zoals hij lag
  }
}

/** Hoe lang tot de volgende blik: vaak als er muziek is, zelden als het stil is, en precies als een nummer afloopt. */
export function wachttijd(s: Speler, nu = Date.now()) {
  if (!s.speelt) return s.plaat ? 12000 : 20000
  const over = (nummerNu(s)?.duur ?? 0) - plekNu(s, nu)
  return Math.max(700, Math.min(5000, over + 400))
}

/** Kijkt mee zolang de app voor staat. Geeft terug hoe je ermee ophoudt. */
export function kijkMee() {
  let gestopt = false
  let wekker: ReturnType<typeof setTimeout> | undefined
  const ronde = async () => {
    await kijk()
    if (!gestopt) wekker = setTimeout(ronde, wachttijd(speler.get()))
  }
  void ronde()
  return () => {
    gestopt = true
    clearTimeout(wekker)
    clearTimeout(straks)
  }
}

export function stopSpeler() {
  opdracht++
  lokaal.los()
  speler.set(LEEG)
}
