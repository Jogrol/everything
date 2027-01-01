import { record } from '@mini/shared/lib/log'
import { createStore } from '@mini/shared/lib/store'
import { plain } from '@mini/shared/agent/find'
import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import * as WebBrowser from 'expo-web-browser'
import { Platform } from 'react-native'
import { topGids, zoekFeeds, zoekGids, type Gids } from '../feed/apple'
import { haal } from '../net'

/**
 * Eén keer overnemen welke podcasts je in Spotify volgt. We vragen alleen die lijst en bewaren geen sleutel:
 * na het ophalen is de toegang weg.
 */
const ID = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? ''
export const kanKoppelen = !!ID && Platform.OS !== 'web'
const TERUG = 'podcasts://login'
const BEWAAR = 'podcasts.inloggen'

export interface Show {
  id: string
  naam: string
  maker: string
  hoes: string
  /** De open versie; zonder is hij alleen in Spotify te horen. */
  open?: Gids
}
export type Koppeling = { stand: 'niets' | 'bezig' } | { stand: 'zoekt' | 'klaar'; shows: Show[]; gehad: number } | { stand: 'mis'; zin: string }
export const koppeling = createStore<Koppeling>({ stand: 'niets' })

const url64 = (b64: string) => b64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const willekeurig = (n: number) => url64(btoa(String.fromCharCode(...Crypto.getRandomBytes(n))))

export async function koppel() {
  const geheim = willekeurig(48)
  const state = willekeurig(12)
  await SecureStore.setItemAsync(BEWAAR, JSON.stringify({ geheim, state }))
  const proef = url64(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, geheim, { encoding: Crypto.CryptoEncoding.BASE64 }))
  const vraag = new URLSearchParams({ client_id: ID, response_type: 'code', redirect_uri: TERUG, scope: 'user-library-read', state, code_challenge_method: 'S256', code_challenge: proef })
  await WebBrowser.openBrowserAsync(`https://accounts.spotify.com/authorize?${vraag}`)
}

/** Spotify keerde terug in de app. */
export async function rondAf(terug: { code?: string; state?: string; error?: string }) {
  const open = JSON.parse((await SecureStore.getItemAsync(BEWAAR)) ?? 'null') as { geheim: string; state: string } | null
  if (!open) return
  await SecureStore.deleteItemAsync(BEWAAR)
  if (!terug.code || terug.state !== open.state) return koppeling.set({ stand: 'mis', zin: terug.error === 'access_denied' ? 'Zonder toestemming kan de app je lijst niet lezen.' : 'Inloggen bij Spotify lukte niet. Probeer het opnieuw.' })
  koppeling.set({ stand: 'bezig' })
  try {
    const r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: ID, grant_type: 'authorization_code', code: terug.code, redirect_uri: TERUG, code_verifier: open.geheim }).toString(),
    })
    if (!r.ok) throw new Error(`sleutel gaf ${r.status}`)
    const { access_token } = (await r.json()) as { access_token: string }
    await zoekOpen(await haalShows(access_token))
  } catch (e) {
    record('spotify overnemen mislukt', String(e))
    koppeling.set({ stand: 'mis', zin: 'Ophalen uit Spotify lukte niet. Probeer het opnieuw.' })
  }
}

interface ShowItem {
  show: { id: string; name: string; publisher?: string; images?: { url: string }[] } | null
}
async function haalShows(sleutel: string) {
  const uit: Show[] = []
  for (let url: string | null = 'https://api.spotify.com/v1/me/shows?limit=50'; url && uit.length < 300; ) {
    const r: Response = await fetch(url, { headers: { Authorization: `Bearer ${sleutel}` } })
    if (!r.ok) throw new Error(`shows gaf ${r.status}`)
    const d = (await r.json()) as { items: ShowItem[]; next: string | null }
    for (const { show } of d.items) if (show) uit.push({ id: show.id, naam: show.name, maker: show.publisher ?? '', hoes: show.images?.[0]?.url ?? '' })
    url = d.next
  }
  return uit
}

const kaal = (naam: string) => plain(naam.replace(/\s*[|(–—].*$/, '')) || plain(naam)
/** Dezelfde podcast heet soms net anders. Bij twijfel liever niets dan de verkeerde. */
export function zelfde(show: Pick<Show, 'naam' | 'maker'>, lijst: Gids[]) {
  const precies = lijst.filter((g) => plain(g.naam) === plain(show.naam))
  const bijna = lijst.filter((g) => kaal(g.naam) === kaal(show.naam))
  const maker = (g: Gids) => !!show.maker && !!g.maker && (plain(g.maker).includes(plain(show.maker)) || plain(show.maker).includes(plain(g.maker)))
  return precies.find(maker) ?? precies[0] ?? bijna.find(maker) ?? (bijna.length === 1 ? bijna[0] : undefined)
}

/** Zoekt bij elke show het open adres. Apple laat maar ongeveer twintig vragen per minuut toe, dus rustig aan. */
export async function zoekOpen(shows: Show[], rust = 1200) {
  koppeling.set({ stand: 'zoekt', shows, gehad: 0 })
  const zet = (id: string, open: Gids | undefined) => koppeling.set((n) => ('shows' in n ? { ...n, gehad: n.gehad + 1, shows: n.shows.map((s) => (s.id === id ? { ...s, open } : s)) } : n))
  const top = await topGids(haal).catch(() => [])
  const uitTop = shows.flatMap((s) => {
    const g = zelfde(s, top)
    return g ? [[s, g] as const] : []
  })
  const feeds = uitTop.length ? await zoekFeeds(haal, uitTop.map(([, g]) => g.id)).catch(() => []) : []
  const gehad = new Set<string>()
  for (const [s, g] of uitTop) {
    const f = feeds.find((x) => x.id === g.id)
    if (!f?.feed) continue
    gehad.add(s.id)
    zet(s.id, { ...f, hoes: f.hoes || g.hoes })
  }
  for (const s of shows) {
    if (gehad.has(s.id)) continue
    let open: Gids | undefined
    for (let keer = 0; keer < 2; keer++) {
      try {
        open = zelfde(s, await zoekGids(haal, s.naam))
        break
      } catch {
        await new Promise((r) => setTimeout(r, rust * 15))
      }
    }
    zet(s.id, open)
    await new Promise((r) => setTimeout(r, rust))
  }
  koppeling.set((n) => ('shows' in n ? { ...n, stand: 'klaar' } : n))
}
