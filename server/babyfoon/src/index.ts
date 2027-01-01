import { DurableObject } from 'cloudflare:workers'

interface Env {
  KAMER: DurableObjectNamespace<Kamer>
  /** Staat ook in de app; houdt vreemden buiten de deur. Het geluid is daar niet van afhankelijk, dat is apart versleuteld. */
  LIJN_SLEUTEL: string
  TURN_ID?: string
  TURN_TOKEN?: string
}

const MAX_BERICHT = 64 * 1024
const MAX_TELEFOONS = 6
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Allow-Methods': 'POST' }

async function klopt(gegeven: string | null, echt: string) {
  if (!gegeven || !echt) return false
  const [a, b] = await Promise.all([gegeven, echt].map((s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
  return crypto.subtle.timingSafeEqual(a!, b!)
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors })

    const kamer = /^\/kamer\/([a-z0-9-]{1,80})$/.exec(url.pathname)?.[1]
    if (kamer) {
      if (!(await klopt(url.searchParams.get('sleutel'), env.LIJN_SLEUTEL))) return new Response('Geen toegang', { status: 403 })
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Verwacht een websocket', { status: 426 })
      return env.KAMER.get(env.KAMER.idFromName(kamer)).fetch(request)
    }

    if (url.pathname === '/ijs' && request.method === 'POST') {
      if (!(await klopt(request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? null, env.LIJN_SLEUTEL))) return new Response('Geen toegang', { status: 403, headers: cors })
      if (!env.TURN_ID || !env.TURN_TOKEN) return Response.json({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }, { headers: cors })
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_ID}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 172_800 }),
      })
      if (!r.ok) {
        console.error('TURN gaf', r.status, await r.text())
        return new Response('Geen doorgeefserver', { status: 502, headers: cors })
      }
      const { iceServers } = await r.json<{ iceServers: unknown }>()
      return Response.json({ iceServers }, { headers: cors })
    }
    return new Response('Niet gevonden', { status: 404 })
  },
} satisfies ExportedHandler<Env>

/** Geeft elk bericht door aan de andere telefoons in dezelfde kamer, en bewaart niets. */
export class Kamer extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  override async fetch() {
    const binnen = this.ctx.getWebSockets()
    // Een telefoon die wegviel, laat soms een lijn achter: de oudste maakt plaats
    if (binnen.length >= MAX_TELEFOONS) binnen[0]!.close(1013, 'vol')
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  override webSocketMessage(van: WebSocket, bericht: string | ArrayBuffer) {
    if (typeof bericht !== 'string' || bericht.length > MAX_BERICHT) return van.close(1009, 'te groot')
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === van) continue
      try {
        ws.send(bericht)
      } catch {
        ws.close(1011, 'weg')
      }
    }
  }

  override webSocketClose(ws: WebSocket) {
    try {
      ws.close()
    } catch {
      /* was al dicht */
    }
  }
}
