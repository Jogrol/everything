import { beforeEach, describe, expect, it, vi } from 'vitest'

const H = vi.hoisted(() => ({
  kept: null as string | null,
  session: (() => new Promise(() => {})) as () => Promise<{ data: { session: unknown } }>,
  event: (_e: string, _s: unknown) => {},
  asked: 0,
}))
const store = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: () => null, length: 0 })
vi.mock('../packages/shared/lib/collection', () => ({ resetCollections: () => {} }))
vi.mock('../packages/shared/lib/log', () => ({ forgetLog: () => {} }))
vi.mock('../packages/shared/lib/platform', () => ({ onActive: () => () => {} }))
vi.mock('../packages/shared/lib/toast', () => ({ toast: () => {} }))
vi.mock('../packages/shared/lib/viewing', () => ({ forgetViewing: async () => {} }))
vi.mock('../packages/shared/lib/supabase', () => {
  const rows = { select: () => rows, eq: () => rows, limit: () => rows, maybeSingle: async () => (H.asked++, { data: { households: { id: 'h1', name: 'Vers', category_order: null } }, error: null }) }
  return {
    storageKey: 'login',
    shared: null,
    supabase: { auth: { getSession: () => H.session(), onAuthStateChange: (f: typeof H.event) => void (H.event = f) }, from: () => rows },
  }
})

const settle = () => new Promise((r) => setTimeout(r, 5))
const inside = { user: { id: 'u1' } }
async function open() {
  vi.resetModules()
  const m = await import('../packages/shared/lib/session')
  void m.initSession()
  await settle()
  return m.session
}

beforeEach(() => {
  store.clear()
  H.asked = 0
  H.session = () => new Promise(() => {})
})
const wasHere = (who = 'u1') => {
  store.set('login', JSON.stringify(inside))
  store.set('mini:household', JSON.stringify({ userId: who, household: { id: 'h1', name: 'Thuis', category_order: null } }))
}

describe('openen', () => {
  it('opent meteen met wat we weten, ook als de login nog vernieuwd moet worden', async () => {
    wasHere()
    expect((await open()).get()).toMatchObject({ ready: true, userId: 'u1', household: { name: 'Thuis' } })
  })
  it('blijft ingelogd als vernieuwen zonder bereik niet lukt', async () => {
    wasHere()
    H.session = async () => ({ data: { session: null } })
    const session = await open()
    H.event('INITIAL_SESSION', null)
    await settle()
    expect(session.get()).toMatchObject({ userId: 'u1', household: { name: 'Thuis' }, failed: false })
    expect(H.asked).toBe(0)
  })
  it('haalt het huishouden op zodra de login weer werkt', async () => {
    wasHere()
    H.session = async () => ({ data: { session: null } })
    const session = await open()
    H.session = async () => ({ data: { session: inside } })
    H.event('TOKEN_REFRESHED', inside)
    await settle()
    expect(session.get().household?.name).toBe('Vers')
  })
  it('gaat naar inloggen als Supabase de login weigert', async () => {
    wasHere()
    const session = await open()
    H.event('SIGNED_OUT', null)
    await settle()
    expect(session.get()).toMatchObject({ userId: null, household: null })
  })
  it('laat niet de lijst van een ander zien', async () => {
    wasHere('iemand-anders')
    expect((await open()).get()).toMatchObject({ ready: false, userId: null })
  })
  it('wacht op Supabase als je hier nog niet was', async () => {
    H.session = async () => ({ data: { session: inside } })
    expect((await open()).get()).toMatchObject({ ready: true, userId: 'u1', household: { name: 'Vers' } })
  })
})
