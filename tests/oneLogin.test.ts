import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import type { Samen, Stand } from '../packages/samen'
import { oneLogin } from '../packages/shared/lib/oneLogin'

const KEY = 'sb-proef-auth-token'
/** Een toestel met meerdere apps: elk een eigen exemplaar, het hoogste stempel wint. Zoals Login.kt. */
function phone() {
  let clock = 1
  const copies: Stand[] = []
  return () => {
    const me = copies.push({ waarde: null, stempel: 0 }) - 1
    const take = (i: number, s: Stand) => void (s.stempel > copies[i]!.stempel && (copies[i] = { ...s }))
    return {
      lees: () => copies[me]!,
      schrijf: (waarde, zelfde) => void (copies[me] = { waarde, stempel: zelfde && copies[me]!.stempel ? copies[me]!.stempel : ++clock }),
      vergeet: () => void (copies[me] = { waarde: null, stempel: 0 }),
      haal: async () => (copies.forEach((s) => take(me, s)), copies[me]!),
      deel: async () => copies.forEach((_, i) => take(i, copies[me]!)),
    } as Samen
  }
}

/** Supabase, die een vernieuwbewijs één keer aanneemt. */
let current = ''
let turn = 0
const log = { refreshed: 0, refused: 0 }
const login = (ttl: number) => {
  const exp = Math.floor(Date.now() / 1000) + ttl
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  current = `r${++turn}`
  return { access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: 'u1', exp, turn })}.c2ln`, refresh_token: current, expires_in: ttl, expires_at: exp, token_type: 'bearer', user: { id: 'u1', aud: 'authenticated' } }
}
vi.stubGlobal('fetch', async (_url: unknown, init: RequestInit) => {
  const { refresh_token } = JSON.parse(String(init.body ?? '{}'))
  if (!refresh_token) return new Response('{}')
  if (refresh_token !== current) {
    log.refused++
    return new Response(JSON.stringify({ code: 'refresh_token_already_used', msg: 'Already Used' }), { status: 400, headers: { 'content-type': 'application/json' } })
  }
  log.refreshed++
  return new Response(JSON.stringify(login(3600)), { headers: { 'content-type': 'application/json' } })
})
afterAll(() => vi.unstubAllGlobals())

const memory = (own?: string) => {
  const m = new Map(own ? [[KEY, own]] : [])
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
function app(samen: Samen, own?: string) {
  const old = memory(own)
  const shared = oneLogin(samen, KEY, old)
  const client = createClient('http://proef.test', 'x', { auth: { storage: shared.storage, storageKey: KEY, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: shared.fetch } })
  return { shared, old, inside: async () => !!(await client.auth.getSession()).data.session }
}

beforeEach(() => Object.assign(log, { refreshed: 0, refused: 0 }))

describe('één login voor alle apps', () => {
  it('neemt de login over die de app al had, en daarna hebben de andere apps hem ook', async () => {
    const add = phone()
    const first = app(add(), JSON.stringify(login(3600)))
    expect(await first.inside()).toBe(true)
    expect(first.old.getItem(KEY)).toBeNull()
    expect(await app(add()).inside()).toBe(true)
  })

  it('vernieuwt één keer voor alle apps, en niemand levert een oud bewijs in', async () => {
    const add = phone()
    const all = [app(add(), JSON.stringify(login(3600))), app(add()), app(add())]
    for (const one of all) expect(await one.inside()).toBe(true)
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 3700_000 })
    for (const one of [...all, all[0]!]) expect(await one.inside()).toBe(true)
    vi.useRealTimers()
    expect(log).toEqual({ refreshed: 1, refused: 0 })
  })

  it('logt overal uit, ook bij een app met een verlopen login', async () => {
    const add = phone()
    const a = app(add(), JSON.stringify(login(1)))
    const b = app(add())
    await a.shared.begin()
    await b.shared.begin()
    await a.shared.leave()
    expect(await b.shared.check()).toBe(false)
    expect(await b.inside()).toBe(false)
    expect(log.refreshed).toBe(0)
  })

  it('kan na uitloggen weer inloggen, en dan doet de rest mee', async () => {
    const add = phone()
    const a = app(add(), JSON.stringify(login(3600)))
    const b = app(add())
    await a.shared.begin()
    await b.shared.begin()
    await a.shared.leave()
    await b.shared.storage.setItem(KEY, JSON.stringify(login(3600)))
    await b.shared.share()
    expect(await a.shared.check()).toBe(true)
    expect(await a.inside()).toBe(true)
  })
})
