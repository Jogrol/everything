import { record } from '@mini/shared/lib/log'
import { isProef, toegang } from './inlog'
import { nepHaal } from './nep'

export class SpotifyFout extends Error {
  constructor(
    readonly status: number,
    readonly reden: string | null,
    /** Seconden tot het weer mag. */
    readonly wacht: number | null = null,
  ) {
    super(`Spotify ${status} ${reden ?? ''}`)
  }
}

type Methode = 'GET' | 'PUT' | 'POST' | 'DELETE'
type Velden = Record<string, string | number | boolean | undefined>
const slaap = (ms: number) => new Promise((klaar) => setTimeout(klaar, ms))
/** Is de dagelijkse ruimte op, dan vragen we niets meer tot het weer mag. */
let dicht = 0

/** Elke opdracht en elke weigering komt in het logboek; gewone vragen niet, en nooit de sleutel of wat je zocht. */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- wordt uitgelezen in vormen.ts */
export async function vraag(methode: Methode, pad: string, velden: Velden = {}, lijf?: unknown): Promise<any> {
  const begin = Date.now()
  const schrijf = (uitkomst: string) => record(`${methode} ${pad}`, { ...(methode === 'GET' ? {} : { ...velden, ...kort(lijf) }), uitkomst, ms: Date.now() - begin })
  try {
    const r = await haal(methode, pad, velden, lijf)
    if (methode !== 'GET') schrijf('ok')
    return r
  } catch (fout) {
    schrijf(fout instanceof Error ? fout.message : String(fout))
    throw fout
  }
}
const kort = (lijf: unknown) => {
  const { uris, ...rest } = (lijf ?? {}) as { uris?: unknown[] }
  return uris ? { ...rest, uris: uris.length, eerste: uris[0] } : rest
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- wordt uitgelezen in vormen.ts */
async function haal(methode: Methode, pad: string, velden: Velden, lijf?: unknown): Promise<any> {
  const zoek = new URLSearchParams(Object.entries(velden).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]]))).toString()
  const adres = zoek ? `${pad}?${zoek}` : pad
  if (isProef) return nepHaal(methode, adres, lijf)
  if (Date.now() < dicht) throw new SpotifyFout(429, 'QUOTA_EXCEEDED', Math.ceil((dicht - Date.now()) / 1000))
  let opnieuw = false
  for (let poging = 0; ; poging++) {
    const sleutel = await toegang(opnieuw)
    const stop = new AbortController()
    const wekker = setTimeout(() => stop.abort(), 12000)
    let antwoord: Response
    try {
      antwoord = await fetch(`https://api.spotify.com/v1${adres}`, {
        method: methode,
        headers: { Authorization: `Bearer ${sleutel}`, ...(lijf ? { 'Content-Type': 'application/json' } : {}) },
        body: lijf ? JSON.stringify(lijf) : undefined,
        signal: stop.signal,
      })
    } finally {
      clearTimeout(wekker)
    }
    if (antwoord.ok) {
      const tekst = antwoord.status === 204 ? '' : await antwoord.text()
      try {
        return tekst ? JSON.parse(tekst) : null
      } catch {
        // Sommige opdrachten antwoorden met een los kenmerk in plaats van JSON
        return null
      }
    }
    if (antwoord.status === 401 && !opnieuw) {
      opnieuw = true
      continue
    }
    const fout = await antwoord.json().catch(() => ({}))
    const reden: string | null = fout.error?.reason ?? null
    const na = Number(antwoord.headers.get('Retry-After') ?? NaN)
    const wacht = Number.isFinite(na) ? na : null
    if (antwoord.status === 429) {
      if (reden === 'QUOTA_EXCEEDED') dicht = Date.now() + (wacht ?? 300) * 1000
      else if (poging < 3 && (wacht ?? 1) <= 5) {
        await slaap((wacht ?? 1) * 1000)
        continue
      }
    }
    throw new SpotifyFout(antwoord.status, reden, wacht)
  }
}

/** Wat er op het scherm komt als iets niet lukt. */
export function uitleg(fout: unknown) {
  if (!(fout instanceof SpotifyFout)) return 'Geen verbinding met Spotify.'
  if (fout.status === 429) {
    const min = Math.ceil((fout.wacht ?? 60) / 60)
    return `Spotify vraagt om even te wachten, ongeveer ${min < 90 ? `${min} min` : `${Math.round(min / 60)} uur`}.`
  }
  if (fout.reden === 'PREMIUM_REQUIRED') return 'Afspelen kan alleen met Spotify Premium.'
  if (fout.status === 404 && fout.reden === 'NO_ACTIVE_DEVICE') return 'Spotify staat nergens aan.'
  if (fout.status === 403) return 'Spotify staat dit niet toe.'
  return 'Dat lukte niet bij Spotify.'
}
