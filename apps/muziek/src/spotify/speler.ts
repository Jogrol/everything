import { record } from '@mini/shared/lib/log'
import { createStore, useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import Constants from 'expo-constants'
import { Linking } from 'react-native'
import { albumKanten, lijstKanten, zelfdeNummer, zoekNummer, zoekPlek } from '../muziek/kanten'
import { SpotifyFout, uitleg, vraag } from './api'
import { FAVORIETEN, favorieten, haalAlbum, haalLijst, ik } from './bieb'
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

/**
 * Spotify meldt na een opdracht nog seconden lang de oude stand, bij speakers het langst. Tot de nieuwe stand
 * binnen is, of tot `tot`, houden we vast aan wat je koos.
 */
interface Verwacht {
  velden: Set<keyof Speler>
  /** Nummers die er lagen voor je tikte. Meldt Spotify iets anders dan deze, dan koos je dat elders en telt het meteen. */
  oude: Set<string>
  /** Na volgende met door elkaar aan weten we alleen dat het dit nummer niet meer hoort te zijn. */
  nietMeer: string | null
  sinds: number
  tot: number
}
const GEDULD = 10_000
let verwacht: Verwacht | null = null

/** Loopt deze stand nog achter op wat je koos? */
function looptAchter(stand: Stand, s: Speler, v: Verwacht) {
  const n = stand.nummer
  if (!n) return 'stil'
  const hoort = nummerNu(s)
  const zelfde = !!hoort && zelfdeNummer(n, hoort)
  if (v.nietMeer) return n.uri === v.nietMeer ? 'volgende' : null
  if (v.velden.has('nr') && !zelfde) return v.oude.has(n.uri) ? 'nummer' : null
  if (v.velden.has('speelt') && stand.speelt !== s.speelt) return 'speelt'
  if (v.velden.has('door') && stand.door !== s.door) return 'door elkaar'
  if (v.velden.has('herhaal') && (stand.herhaal === 'track') !== s.herhaal) return 'herhaal'
  if (v.velden.has('apparaat') && stand.apparaat?.id !== s.apparaat?.id) return 'speaker'
  if (v.velden.has('ms') && zelfde && Math.abs(stand.ms - plekNu(s)) > 4000) return 'plek'
  return null
}

/** Opdrachten gaan een voor een de deur uit, anders kan de een de ander inhalen. */
let rij: Promise<unknown> | null = null
let laatsteKeuze = 0
function opBeurt(mijn: number, vervalt: boolean, doe: () => Promise<unknown>) {
  const voor = rij
  const klaar = (async () => {
    if (voor) await Promise.race([voor, slaap(6000)])
    // Er is al een ander nummer gekozen; dit hoeft Spotify niet meer te weten
    if (vervalt && mijn < laatsteKeuze) return record('overgeslagen', { opdracht: mijn })
    await doe()
  })()
  const af = klaar
    .catch(() => {})
    .finally(() => {
      if (rij === af) rij = null
    })
  rij = af
  return klaar
}

interface Hoe {
  /** Een nieuw nummer of een nieuwe plaat: wat er nog voor in de rij stond, vervalt. */
  keuze?: boolean
  /** Welk nummer er komt weet alleen Spotify. */
  onbekend?: boolean
}
async function opdrachtAan(wat: string, doe: () => Promise<unknown>, nieuw: Partial<Speler> = {}, { keuze, onbekend }: Hoe = {}) {
  const oud = speler.get()
  const mijn = ++opdracht
  if (keuze) laatsteKeuze = mijn
  zet(nieuw)
  const was = nummerNu(oud)
  const wordt = nummerNu(speler.get())
  record('tik', { opdracht: mijn, wat, nummer: wordt?.titel, speaker: oud.apparaat && [oud.apparaat.naam, oud.apparaat.soort, oud.apparaat.vast ? 'alleen via Spotify-app' : 'web'].join(', ') })
  const velden = Object.keys(nieuw) as (keyof Speler)[]
  const nog = verwacht && Date.now() < verwacht.tot ? verwacht : null
  verwacht = { velden: new Set([...(nog?.velden ?? []), ...velden]), oude: new Set([...(nog?.oude ?? []), ...(was && was.uri !== wordt?.uri ? [was.uri, ...(was.anders ? [was.anders] : [])] : [])]), nietMeer: onbekend ? (was?.uri ?? null) : null, sinds: Date.now(), tot: Infinity }
  try {
    await opBeurt(mijn, 'op' in nieuw || !!onbekend, doe)
    if (mijn === opdracht) {
      if (verwacht) verwacht.tot = Date.now() + GEDULD
      kijkOver(700)
    }
    return true
  } catch (fout) {
    record('mislukt', { opdracht: mijn, wat, fout: String(fout) })
    if (mijn === opdracht) {
      verwacht = null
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
  record('via Spotify-app')
  await maakVast()
  try {
    // De Spotify-app antwoordt soms niet; dan niet eeuwig wachten
    return await Promise.race([app(), slaap(8000).then(() => Promise.reject(new Error('stil')))])
  } catch (fout) {
    record('Spotify-app weigert', String(fout))
    toast(`${speler.get().apparaat?.naam ?? 'Deze speaker'} luistert niet naar deze app.`, { label: 'Speel hier', run: () => void speelHier(true) }, 8000)
    throw new Gemeld()
  }
}
const bedien = (methode: 'PUT' | 'POST', pad: string, velden: Record<string, string | number | boolean>, wat: Opdracht, waarde = 0, uri = '') =>
  ofViaApp(
    () => vraag(methode, `/me/player/${pad}`, velden),
    () => lokaal.doe(wat, waarde, uri),
  )

/**
 * De Spotify-app kent geen losse rij nummers. Favorieten spelen we daarom als de lijst die Spotify er zelf van heeft.
 * Lukt dat niet, dan speelt het eerste en gaan er een paar in de wachtrij. Niet meer: wat daar staat gaat voor op elk
 * album dat je daarna opzet, en een app kan de wachtrij niet leegmaken.
 */
const MAX_RIJ = 10
/** Wat wij in die wachtrij zetten en nog niet speelde. Leegmaken kan een app hem niet, dus zetten we er niets dubbel in. */
let inRij: string[] = []

/** Speelt je favorieten als lijst en kijkt of het goede nummer klinkt; deze lijst staat niet in de uitleg van Spotify. */
async function speelFavorieten(uri: string) {
  const alle = favorieten.get() ?? []
  const plek = alle.findIndex((n) => n.uri === uri)
  const mij = ik.get()
  if (plek < 0 || !mij) return false
  const mijn = opdracht
  let hoort: string | null = null
  try {
    await lokaal.speel(`spotify:user:${mij}:collection`, plek)
    for (let i = 0; i < 4; i++) {
      await slaap(700)
      // Intussen koos je iets anders; dan hoeft er ook geen wachtrij meer bij
      if (mijn !== opdracht) return true
      const { nummer } = naarStand(await vraag('GET', '/me/player'))
      hoort = nummer?.titel ?? null
      if (nummer && zelfdeNummer(nummer, alle[plek]!)) {
        record('favorieten als lijst', { plek })
        return true
      }
    }
  } catch (fout) {
    hoort = String(fout)
  }
  record('favorieten als lijst lukt niet', { plek, hoort })
  return false
}

async function speelViaApp(wat: Opzet, wasDoor: boolean) {
  const plek = wat.offset && 'position' in wat.offset ? wat.offset.position : 0
  // Met door elkaar aan begint de Spotify-app bij een willekeurig nummer in plaats van het gekozen
  if (wasDoor) await lokaal.doe('hussel', 0)
  if (wat.context_uri) await lokaal.speel(wat.context_uri, plek)
  else if (wat.uris?.[plek] && !(wat.uris.length > 1 && (await speelFavorieten(wat.uris[plek]!)))) {
    await lokaal.speel(wat.uris[plek]!, 0)
    void (async () => {
      const mijn = opdracht
      for (const uri of wat.uris!.slice(plek + 1, plek + 1 + MAX_RIJ)) {
        if (mijn !== opdracht) return
        if (inRij.includes(uri)) continue
        inRij.push(uri)
        await lokaal.doe('erbij', 0, uri)
      }
    })().catch((fout) => record('wachtrij lukt niet', String(fout)))
  }
  if (wasDoor && speler.get().door) await lokaal.doe('hussel', 1)
  if (wat.position_ms) await lokaal.doe('spoel', wat.position_ms)
}

async function speelAf(wat: Opzet, wasDoor = speler.get().door) {
  const op = speler.get().apparaat?.id ?? undefined
  try {
    return await ofViaApp(
      () => vraag('PUT', '/me/player/play', { device_id: op }, wat),
      () => speelViaApp(wat, wasDoor),
    )
  } catch (fout) {
    if (!(fout instanceof SpotifyFout) || fout.status !== 404) throw fout
  }
  // Nergens staat Spotify aan: maak de app op deze telefoon wakker
  await maakWakker(wat, wasDoor)
}

const openSpotify = () => void Linking.openURL('spotify:').catch(() => Linking.openURL('https://open.spotify.com'))

/** Verbindt met de Spotify-app op deze telefoon, en zegt het als dat niet kan. */
async function maakVast() {
  if (!lokaal.geinstalleerd()) {
    record('Spotify-app niet gevonden')
    toast('Zet de Spotify-app op deze telefoon, die speelt de muziek.', { label: 'Haal op', run: () => void Linking.openURL('https://play.google.com/store/apps/details?id=com.spotify.music') }, 8000)
    throw new Gemeld()
  }
  try {
    await lokaal.verbind()
  } catch (fout) {
    record('Spotify-app onbereikbaar', String((fout as { code?: string }).code ?? fout))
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

async function maakWakker(wat: Opzet, wasDoor: boolean) {
  await maakVast()
  const hier = await wachtOpTelefoon()
  if (!hier) return speelViaApp(wat, wasDoor)
  zet({ apparaat: hier })
  return vraag('PUT', '/me/player/play', { device_id: hier.id! }, wat)
}

/** Haalt de muziek van een speaker naar deze telefoon. */
export const speelHier = (speel = speler.get().speelt) =>
  opdrachtAan('speel hier', async () => {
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
  const telefoons = lijst.filter((d) => !d.vast && d.soort.toLowerCase() === 'smartphone')
  return telefoons.find((d) => d.naam === naam) ?? (telefoons.length === 1 ? telefoons[0] : undefined)
}

export async function apparaten(): Promise<Apparaat[]> {
  const r = await vraag('GET', '/me/player/devices')
  const lijst: Apparaat[] = (r?.devices ?? []).map(naarApparaat)
  record('speakers', lijst.map((d) => [d.naam, d.soort, d.vast ? 'alleen via Spotify-app' : 'web', d.actief ? 'actief' : ''].filter(Boolean).join(', ')))
  return lijst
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

/** Wat er in de wachtrij van Spotify voor deze plaat staat. Dat speelt eerst, tussen de nummers van de plaat door. */
async function ervoor(plaat: Plaat) {
  const rijtje = await wachtrij()
  const eigen = rijtje.findIndex((n) => zoekNummer(plaat.kanten, n))
  return eigen < 0 ? rijtje : rijtje.slice(0, eigen)
}

/** Zegt het meteen als er nog nummers voorgaan, anders lijkt het of je album na een nummer afbreekt. */
async function meldWachtrij(plaat: Plaat) {
  const mijn = opdracht
  await slaap(2500)
  if (mijn !== opdracht) return
  const s = speler.get()
  // Na het laatste nummer verzint Spotify zelf iets, en door elkaar is de volgorde niet te voorspellen
  if (s.door || !buur(s, 1)) return
  const voor = await ervoor(plaat)
  record('wachtrij voor de plaat', { nummers: voor.length })
  if (!voor.length || mijn !== opdracht) return
  const aantal = voor.length >= 20 ? 'minstens 20 nummers' : voor.length === 1 ? '1 nummer' : `${voor.length} nummers`
  toast(`In de wachtrij van Spotify ${voor.length === 1 ? 'staat' : 'staan'} nog ${aantal}. Die ${voor.length === 1 ? 'gaat' : 'gaan'} voor.`, { label: 'Sla over', run: () => void slaWachtrijOver() }, 12_000)
}

/** De plaat waar een nummer uit de wachtrij tussendoor kwam, en waar hij verder moet. */
let onderbroken: { plaat: Plaat; kant: number; nr: number } | null = null

/** Leegmaken mag een app de wachtrij niet. Doorspoelen wel: daarna speelt de plaat verder waar hij was. */
export function slaWachtrijOver() {
  const s = speler.get()
  const doel = s.plaat && adres(s.plaat.bron) ? { plaat: s.plaat, kant: s.kant, nr: s.nr } : onderbroken
  if (!doel || !buur({ ...s, ...doel, door: false }, 1)) return Promise.resolve(false)
  const { plaat, kant, nr } = doel
  onderbroken = null
  return opdrachtAan(
    'wachtrij overslaan',
    async () => {
      const mijn = opdracht
      // Spotify noemt er hoogstens twintig tegelijk
      for (let ronde = 0; ronde < 6; ronde++) {
        const voor = await ervoor(plaat)
        if (!voor.length) break
        for (const n of voor) {
          if (mijn !== opdracht) return
          verwacht?.oude.add(n.uri)
          await bedien('POST', 'next', {}, 'volgende')
        }
        await slaap(1200)
      }
      if (mijn !== opdracht) return
      inRij = []
      await speelAf(opzetVan(plaat, kant, nr), s.door)
    },
    { plaat, kant, nr, ms: 0, op: Date.now(), speelt: true },
    { keuze: true },
  )
}

/** Legt een plaat op en speelt hem vanaf dit nummer. */
export async function leg(plaat: Plaat, kant = 0, nr = 0, hussel = false) {
  if (!plaat.kanten[kant]?.[nr]) return false
  const nu = speler.get()
  onderbroken = null
  const gelukt = await opdrachtAan(
    `leg ${plaat.bron.soort} ${plaat.bron.titel}`,
    async () => {
      await speelAf(opzetVan(plaat, kant, nr), nu.door)
      // De muziek speelt al; lukt dit niet, dan hoeft de plaat er niet af
      if (hussel || nu.door) await bedien('PUT', 'shuffle', { state: hussel }, 'hussel', +hussel).catch((fout) => record('door elkaar lukt niet', String(fout)))
    },
    { plaat, kant, nr, ms: 0, op: Date.now(), speelt: true, door: hussel, opgezet: nu.opgezet + 1 },
    { keuze: true },
  )
  if (gelukt && adres(plaat.bron)) void meldWachtrij(plaat).catch((fout) => record('wachtrij niet te zien', String(fout)))
  return gelukt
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
  if (kant === nu.kant && nr === nu.nr && nu.speelt) return opdrachtAan('spoel', () => bedien('PUT', 'seek', { position_ms: Math.round(ms) }, 'spoel', Math.round(ms)), plek)
  return opdrachtAan('naald', () => speelAf(opzetVan(nu.plaat!, kant, nr, Math.round(ms))), plek, { keuze: true })
}

export function wissel() {
  const nu = speler.get()
  if (!nu.plaat) return Promise.resolve(false)
  const ms = plekNu(nu)
  if (nu.speelt) return opdrachtAan('pauze', () => bedien('PUT', 'pause', {}, 'pauze'), { speelt: false, ms, op: Date.now() })
  return opdrachtAan(
    'hervat',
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
  return opdrachtAan('volgende', () => bedien('POST', 'next', {}, 'volgende'), plek ? { ...plek, ms: 0, op: Date.now() } : {}, { onbekend: !plek })
}
export function vorige() {
  const nu = speler.get()
  const plek = buur(nu, -1)
  if (plekNu(nu) > 4000 || (!plek && !nu.door)) return opdrachtAan('naar begin', () => bedien('PUT', 'seek', { position_ms: 0 }, 'spoel'), { ms: 0, op: Date.now() })
  return opdrachtAan('vorige', () => bedien('POST', 'previous', {}, 'vorige'), plek ? { ...plek, ms: 0, op: Date.now() } : {}, { onbekend: !plek })
}

export const zetDoor = (door: boolean) => opdrachtAan('door elkaar', () => bedien('PUT', 'shuffle', { state: door }, 'hussel', +door), { door })
export const zetHerhaal = (herhaal: boolean) => opdrachtAan('herhaal', () => bedien('PUT', 'repeat', { state: herhaal ? 'track' : 'off' }, 'herhaal', +herhaal), { herhaal })
export const speelHierna = (n: Nummer) => opdrachtAan('speel hierna', () => bedien('POST', 'queue', { uri: n.uri }, 'erbij', 0, n.uri))
export const zetVolume = (v: number) => {
  const a = speler.get().apparaat
  return opdrachtAan('volume', () => bedien('PUT', 'volume', { volume_percent: Math.round(v) }, 'volume', Math.round(v)), { apparaat: a && { ...a, volume: v } })
}
/** Een speaker als Sonos kiezen mag alleen Spotify zelf. Staat hij daar eenmaal aan, dan bedient deze app hem gewoon. */
const kiesInSpotify = (naam: string) => toast(`Kies ${naam} één keer in Spotify, bij het speakertje onderin. Daarna bedien je hem hier.`, { label: 'Open Spotify', run: openSpotify }, 15_000)

export const speelOp = (a: Apparaat) =>
  opdrachtAan(
    `naar ${a.naam}`,
    async () => {
      try {
        await vraag('PUT', '/me/player', {}, { device_ids: [a.id], play: speler.get().speelt })
      } catch (fout) {
        if (!weigert(fout) && !a.vast) throw fout
        kiesInSpotify(a.naam)
        throw new Gemeld()
      }
    },
    { apparaat: a },
  )

export async function wachtrij(): Promise<Nummer[]> {
  const r = await vraag('GET', '/me/player/queue')
  return (r?.queue ?? []).flatMap((t: unknown) => naarNummer(t) ?? [])
}
/** Springt naar een nummer uit de wachtrij. Staat het niet op de plaat, dan zetten we door tot het er is. */
export function springNaar(n: Nummer, hoeveelste: number) {
  const s = speler.get()
  const plek = s.plaat && zoekPlek(s.plaat.kanten, n.uri, { kant: s.kant, nr: s.nr + 1 })
  if (plek) return naar(plek.kant, plek.nr)
  return opdrachtAan('spring in wachtrij', async () => {
    for (let i = 0; i <= hoeveelste; i++) await bedien('POST', 'next', {}, 'volgende')
  }, {}, { onbekend: true })
}

// ---- meekijken met wat Spotify doet

/** Bij welke plaat hoort wat er nu speelt? */
async function plaatBij(stand: Stand, nu: Plaat | null): Promise<Plaat> {
  const n = stand.nummer!
  const [, soort, id] = stand.uit?.split(':') ?? []
  // Een speaker zegt er vaak niet bij waar het nummer uit komt, en bij een los nummer noemt Spotify soms het album
  if (nu && zoekNummer(nu.kanten, n) && (!stand.uit || !adres(nu.bron) || adres(nu.bron) === stand.uit)) return nu
  const fav = stand.uit?.endsWith(':collection') ? (favorieten.get() ?? []).filter((x) => x.speelbaar) : []
  const hier = fav.findIndex((x) => zelfdeNummer(x, n))
  if (hier >= 0) return favorietenPlaat(hier)
  try {
    const plaat = soort === 'album' && id ? await albumPlaat(id) : soort === 'playlist' && id ? await lijstPlaat(id) : null
    if (plaat && zoekNummer(plaat.kanten, n)) return plaat
  } catch (fout) {
    // Lijsten van Spotify zelf mag een app niet inzien; het nummer draait dan als single
    if (!(fout instanceof SpotifyFout)) throw fout
  }
  return nu?.bron.id === n.uri ? nu : losPlaat(n)
}

let gemeld = ''
/** Schrijft alleen op wat er anders is dan de vorige keer. */
function meldStand(stand: Stand) {
  const regel = { nummer: stand.nummer?.titel ?? null, id: stand.nummer?.uri.split(':').at(-1), uit: stand.uit?.split(':').slice(-2).join(':') ?? null, speelt: stand.speelt, door: stand.door, speaker: stand.apparaat?.naam ?? null, vast: stand.apparaat?.vast }
  const nu = JSON.stringify(regel)
  if (nu !== gemeld) record('Spotify meldt', regel)
  gemeld = nu
}

/** Vraagt Spotify wat er speelt en legt dat op de draaitafel. */
export async function kijk() {
  const mijn = opdracht
  const toen = Date.now()
  try {
    const r = await vraag('GET', '/me/player')
    const nu = Date.now()
    const stand = naarStand(r)
    meldStand(stand)
    if (mijn !== opdracht) return
    const voor = speler.get()
    let bleef = false
    if (verwacht) {
      const achter = looptAchter(stand, voor, verwacht)
      if (achter && nu < verwacht.tot) {
        record('loopt achter', { opdracht: mijn, op: achter, ms: nu - verwacht.sinds })
        if (verwacht.tot !== Infinity) kijkOver(1000)
        return
      }
      record(achter ? 'niet overgenomen' : 'overgenomen', { opdracht: mijn, op: achter ?? undefined, ms: nu - verwacht.sinds })
      bleef = achter === 'nummer'
      if (achter === 'speaker' && voor.apparaat?.vast) kiesInSpotify(voor.apparaat.naam)
      verwacht = null
    }
    if (!stand.nummer) {
      // Niets meer actief, of een podcast: laat de plaat liggen, maar stil
      if (voor.speelt) zet({ speelt: false, ms: plekNu(voor), op: nu })
      return
    }
    const gespeeld = inRij.indexOf(stand.nummer.uri)
    if (gespeeld >= 0) inRij = inRij.slice(gespeeld + 1)
    const plaat = await plaatBij(stand, voor.plaat)
    if (mijn !== opdracht) return
    const plek = zoekNummer(plaat.kanten, stand.nummer, plaat === voor.plaat ? { kant: voor.kant, nr: voor.nr } : undefined) ?? { kant: 0, nr: 0 }
    const anders = !!voor.plaat && plaat.bron.id !== voor.plaat.bron.id
    if (anders) record('andere plaat', { van: voor.plaat!.bron.titel, naar: plaat.bron.titel, soort: plaat.bron.soort })
    // Het antwoord was even onderweg; reken met het midden van de reis
    const ms = stand.ms + (stand.speelt ? (nu - toen) / 2 : 0)
    zet({ plaat, ...plek, ms, op: nu, speelt: stand.speelt, door: stand.door, herhaal: stand.herhaal === 'track', apparaat: stand.apparaat ?? voor.apparaat })
    // Nog steeds hetzelfde album, maar dit nummer staat er niet op: het komt uit de wachtrij
    const verder = anders && plaat.bron.soort === 'los' && !!stand.uit && adres(voor.plaat!.bron) === stand.uit ? buur({ ...voor, door: stand.door }, 1) : null
    if (verder) onderbroken = { plaat: voor.plaat!, ...verder }
    else if (plaat.bron.soort !== 'los') onderbroken = null
    if (verder) {
      toast(`${stand.nummer.titel} komt uit de wachtrij van Spotify.`, { label: 'Verder met album', run: () => void slaWachtrijOver() }, 12_000)
    } else if (bleef) {
      toast(`Spotify bleef bij ${stand.nummer.titel}.`, { label: 'Probeer opnieuw', run: () => void leg(voor.plaat!, voor.kant, voor.nr, voor.door) }, 7000)
    } else if (anders && plaat.bron.soort !== 'los' && voor.plaat!.bron.soort !== 'los') {
      toast(`${plaat.bron.titel} is opgezet`, { label: 'Zet terug', run: () => void leg(voor.plaat!, voor.kant, voor.nr).then((ok) => ok && naar(voor.kant, voor.nr, plekNu(voor, toen))) }, 7000)
    }
  } catch (fout) {
    // Geen verbinding: de plaat blijft liggen zoals hij lag
    record('meekijken lukt niet', String(fout))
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
  verwacht = null
  inRij = []
  lokaal.los()
  speler.set(LEEG)
}
