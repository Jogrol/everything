import { createStore, useStore } from '@mini/shared/lib/store'
import Constants from 'expo-constants'
import * as Crypto from 'expo-crypto'
import * as WebBrowser from 'expo-web-browser'
import { kluis } from './kluis'

/** Zonder Client ID draait de app met verzonnen platen, handig om aan het ontwerp te werken. */
export const clientId = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? ''
export const isProef = !clientId
/** De proefversie heeft een eigen adres, anders weet Android niet welke van de twee het inloggen moet afmaken. */
export const TERUG = `${Constants.expoConfig?.scheme ?? 'muziek'}://login`
const TOKEN = 'https://accounts.spotify.com/api/token'
const MAG = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-library-read',
  'user-library-modify',
  'user-follow-read',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-private',
  'playlist-modify-public',
  'app-remote-control',
].join(' ')

interface Sleutels {
  toegang: string
  verloopt: number
  vernieuw: string
}
export const inlog = createStore<{ klaar: boolean; binnen: boolean }>({ klaar: false, binnen: false })
export const useInlog = () => useStore(inlog)
let sleutels: Sleutels | null = null

const url64 = (b64: string) => b64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const willekeurig = (n: number) => url64(btoa(String.fromCharCode(...Crypto.getRandomBytes(n))))

export async function beginInlog() {
  if (isProef) return inlog.set({ klaar: true, binnen: false })
  sleutels = JSON.parse((await kluis.lees('sleutels').catch(() => null)) ?? 'null')
  inlog.set({ klaar: true, binnen: !!sleutels })
}

/** Opent de inlogpagina van Spotify; die keert terug naar muziek://login. */
export async function logIn() {
  if (isProef) return inlog.set({ klaar: true, binnen: true })
  const geheim = willekeurig(48)
  const state = willekeurig(12)
  await kluis.zet('inloggen', JSON.stringify({ geheim, state }))
  const proef = url64(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, geheim, { encoding: Crypto.CryptoEncoding.BASE64 }))
  const vraag = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: TERUG, scope: MAG, state, code_challenge_method: 'S256', code_challenge: proef })
  await WebBrowser.openBrowserAsync(`https://accounts.spotify.com/authorize?${vraag}`)
}

/** Rondt het inloggen af met wat Spotify meegaf. Geeft een zin terug als het niet lukte. */
export async function rondAf(terug: { code?: string; state?: string; error?: string }): Promise<string | null> {
  const open = JSON.parse((await kluis.lees('inloggen')) ?? 'null') as { geheim: string; state: string } | null
  if (!open) return inlog.get().binnen ? null : 'Dit inloggen is verlopen. Probeer het opnieuw.'
  await kluis.wis('inloggen')
  if (terug.error === 'access_denied') return 'Zonder toestemming kan de app niet bij je muziek.'
  if (!terug.code || terug.state !== open.state) return 'Inloggen bij Spotify lukte niet. Probeer het opnieuw.'
  try {
    await bewaar(await vraagSleutels({ grant_type: 'authorization_code', code: terug.code, redirect_uri: TERUG, code_verifier: open.geheim }))
    inlog.set({ klaar: true, binnen: true })
    return null
  } catch {
    return 'Inloggen bij Spotify lukte niet. Probeer het opnieuw.'
  }
}

export async function logUit() {
  sleutels = null
  await kluis.wis('sleutels')
  inlog.set({ klaar: true, binnen: false })
}

async function vraagSleutels(velden: Record<string, string>) {
  const antwoord = await fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, ...velden }).toString() })
  const json = await antwoord.json().catch(() => ({}))
  if (!antwoord.ok) throw Object.assign(new Error(json.error ?? 'inloggen'), { reden: json.error })
  return json as { access_token: string; expires_in: number; refresh_token?: string }
}

async function bewaar(json: Awaited<ReturnType<typeof vraagSleutels>>) {
  sleutels = { toegang: json.access_token, verloopt: Date.now() + (json.expires_in - 60) * 1000, vernieuw: json.refresh_token ?? sleutels?.vernieuw ?? '' }
  await kluis.zet('sleutels', JSON.stringify(sleutels))
}

let bezig: Promise<string> | null = null
/** Een geldige toegangssleutel. Vernieuwt er hoogstens één tegelijk, want de oude vernieuwsleutel vervalt meteen. */
export function toegang(nieuw = false): Promise<string> {
  if (!sleutels) return Promise.reject(new Error('uitgelogd'))
  if (!nieuw && Date.now() < sleutels.verloopt) return Promise.resolve(sleutels.toegang)
  return (bezig ??= (async () => {
    try {
      await bewaar(await vraagSleutels({ grant_type: 'refresh_token', refresh_token: sleutels!.vernieuw }))
      return sleutels!.toegang
    } catch (fout) {
      // Na een half jaar verloopt de toestemming; dan moet je opnieuw inloggen
      if ((fout as { reden?: string }).reden === 'invalid_grant') await logUit()
      throw fout
    } finally {
      bezig = null
    }
  })())
}
