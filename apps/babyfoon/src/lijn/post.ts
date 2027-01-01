import { elke } from './klok'

const URL_LIJN = process.env.EXPO_PUBLIC_LIJN_URL ?? ''
const SLEUTEL = process.env.EXPO_PUBLIC_LIJN_SLEUTEL ?? ''
export const ingesteld = !!URL_LIJN && !!SLEUTEL

/** Verbinding met een kamer op de tussenserver. Komt vanzelf terug na een storing. */
export function openPost(kamer: string, opBericht: (tekst: string) => void, opOpen: () => void = () => {}) {
  let ws: WebSocket | null = null
  let dicht = false
  let gehoord = 0

  const verbind = () => {
    if (dicht) return
    gehoord = Date.now()
    const nieuw = new WebSocket(`${URL_LIJN.replace(/^http/, 'ws')}/kamer/${kamer}?sleutel=${encodeURIComponent(SLEUTEL)}`)
    ws = nieuw
    nieuw.onopen = () => {
      if (ws !== nieuw) return
      gehoord = Date.now()
      opOpen()
    }
    nieuw.onmessage = (e) => {
      if (ws !== nieuw) return
      gehoord = Date.now()
      if (e.data !== 'pong') opBericht(String(e.data))
    }
    nieuw.onclose = nieuw.onerror = () => {
      if (ws === nieuw) ws = null
    }
  }
  verbind()

  const stopHerstel = elke(2500, () => {
    // Een dode verbinding merk je niet vanzelf: stilte op de ping is genoeg reden om opnieuw te beginnen
    if (ws && Date.now() - gehoord > 25_000) {
      const oud = ws
      ws = null
      oud.close()
    }
    if (!ws) verbind()
  })
  const stopPing = elke(10_000, () => ws?.readyState === 1 && ws.send('ping'))

  return {
    stuur(tekst: string) {
      if (ws?.readyState !== 1) return false
      ws.send(tekst)
      return true
    },
    sluit() {
      dicht = true
      stopHerstel()
      stopPing()
      ws?.close()
      ws = null
    },
  }
}
export type Post = ReturnType<typeof openPost>

let bewaard: { servers: RTCIceServer[]; op: number } | null = null

/** Adressen om elkaar te vinden, met de doorgeefserver erbij. De toegang geldt 48 uur en wordt na 12 uur vernieuwd. */
export async function ijsServers(): Promise<RTCIceServer[]> {
  if (bewaard && Date.now() - bewaard.op < 12 * 3600_000) return bewaard.servers
  try {
    const r = await Promise.race([
      fetch(`${URL_LIJN}/ijs`, { method: 'POST', headers: { Authorization: `Bearer ${SLEUTEL}` } }),
      new Promise<never>((_, nee) => {
        const stop = elke(5000, () => (stop(), nee(new Error('te laat'))))
      }),
    ])
    if (!r.ok) throw new Error(String(r.status))
    const { iceServers } = (await r.json()) as { iceServers: RTCIceServer[] }
    bewaard = { servers: iceServers, op: Date.now() }
    return iceServers
  } catch {
    // Zonder antwoord lukt het thuis op dezelfde wifi meestal nog wel
    return bewaard?.servers ?? [{ urls: 'stun:stun.cloudflare.com:3478' }]
  }
}
