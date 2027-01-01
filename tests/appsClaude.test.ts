import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('expo-sqlite/localStorage/install', () => ({}))
vi.mock('react-native', () => ({}))
vi.hoisted(() => {
  const la = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => la.get(k) ?? null, setItem: (k: string, w: string) => void la.set(k, w), removeItem: (k: string) => void la.delete(k) })
})
const router = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn(), canGoBack: () => true, setParams: vi.fn(), dismissTo: vi.fn() }))
vi.mock('expo-router', () => ({ router, usePathname: () => '/' }))
vi.mock('../packages/shared/lib/supabase', () => ({ isDemo: true, supabase: null }))
vi.mock('../packages/shared/lib/log', () => ({ record: () => {} }))
vi.mock('../packages/shared/lib/session', () => ({ initSession: async () => {}, session: { get: () => ({ userId: 'u1', household: { id: 'h1' } }) } }))
vi.mock('../packages/shared/todos/members', () => ({ members: { get: () => [{ user_id: 'u1', display_name: 'Ada' }, { user_id: 'u2', display_name: 'Bo' }] } }))
vi.mock('../apps/boodschappen/src/jumbo/choices', () => ({ loadChosen: async () => new Map(), saveChosen: async () => {} }))
vi.mock('../apps/boodschappen/src/jumbo/web', () => ({ jumbo: {}, show: vi.fn(), webMode: { set: () => {} } }))

/** Verzonnen gegevens per tabel. */
const db = vi.hoisted((): Record<string, any[]> => ({}))
vi.mock('../packages/shared/lib/collection', () => ({
  getCollection: (table: string) => ({
    refresh: async () => {},
    items: { get: () => db[table] },
    update: async (id: string, patch: object) => void (db[table] = db[table]!.map((r) => (r.id === id ? { ...r, ...patch } : r))),
  }),
}))

import { runAction } from '../packages/shared/agent/define'
import { acties as boodschappen } from '../apps/boodschappen/src/acties'
import { basket } from '../apps/boodschappen/src/jumbo/store'
import { show } from '../apps/boodschappen/src/jumbo/web'
import { currentToast } from '../packages/shared/lib/toast'
import { acties as taken } from '../apps/taken/src/acties'

const item = (id: string, name: string, quantity: string | null = null) => ({ id, name, quantity, category: null, checked: false, checked_at: null, not_at_jumbo: false })
const todo = (id: string, title: string, list: string, assignee: string | null) => ({ id, title, list, assignee, notes: null, due_date: null, done: false, done_at: null, parent_id: null, position: 1 })

beforeEach(() => {
  db.shopping_items = [item('s1', 'Komkommer', '2'), item('s2', 'Pasta')]
  db.todos = [todo('t1', 'Fiets plakken', 'soon', 'u2'), todo('t2', 'Schuur opruimen', 'later', 'u1')]
  basket.set({})
  vi.clearAllMocks()
})

describe('Claude en het Jumbo-mandje', () => {
  const doe = (naam: string, input: object = {}) => runAction(boodschappen, naam, input, { late: false })
  it('vult, wisselt van product, zet terug en vinkt af na bestellen', async () => {
    const vol = await doe('vul_jumbo')
    expect(vol).toMatchObject({ said: 'zette 2 boodschappen in je Jumbo-mandje', result: { bezig: false, nog_niet_erin: [] } })
    expect(basket.get().s2?.title).toBe('Spaghetti')

    const { producten } = (await doe('jumbo_zoek', { boodschap: 'pasta' })).result as { producten: { product: string }[] }
    const penne = producten.find((p) => p.product.startsWith('Penne'))!.product
    const wissel = await doe('jumbo_wijzig', { boodschap: 'pasta', product: penne, aantal: 3 })
    expect(basket.get().s2).toMatchObject({ title: 'Penne rigate', count: 3 })
    // De melding van Claude heeft de knop "Zet terug"; de app praat daar niet doorheen
    expect(currentToast.get()).toBeNull()
    await wissel.back!.run()
    expect(basket.get().s2).toMatchObject({ title: 'Spaghetti', count: 1 })

    expect((await doe('jumbo_wijzig', { boodschap: 'komkommer', aantal: 0 })).said).toBe('haalde Komkommer uit je mandje')
    expect(basket.get().s1).toBeNull()

    await doe('jumbo_bestellen')
    expect(show).toHaveBeenCalledWith('bestellen', '/mandje')
    const klaar = await doe('jumbo_besteld')
    expect(db.shopping_items!.map((i) => i.checked)).toEqual([false, true])
    await klaar.back!.run()
    expect(db.shopping_items!.some((i) => i.checked)).toBe(false)
    expect(basket.get().s2?.title).toBe('Spaghetti')
  })
  it('zegt wat er mis is', async () => {
    await expect(doe('jumbo_bestellen')).rejects.toThrow('nog leeg')
    await expect(doe('jumbo_wijzig', { boodschap: 'pasta', aantal: 2 })).rejects.toThrow('ligt niet in het mandje')
    await expect(doe('jumbo_zoek', { boodschap: 'kaas' })).rejects.toThrow('Wel: Komkommer, Pasta')
  })
})

describe('Claude en Taken', () => {
  const doe = (naam: string, input: object = {}) => runAction(taken, naam, input, { late: false })
  it('toont de taken van één persoon', async () => {
    const r = await doe('open', { scherm: 'lijst', voor: 'bo' })
    expect(r.result).toMatchObject({ binnenkort: [{ id: 't1' }], later: [] })
    expect((await doe('open', { scherm: 'lijst', voor: 'mij' })).said).toBe('toont de taken voor jou')
    await expect(doe('open', { scherm: 'lijst', voor: 'Zed' })).rejects.toThrow('Wel: Ada, Bo')
  })
  it('trekt een taak uit Later en opent die', async () => {
    expect((await doe('verras_me')).said).toBe('trok Schuur opruimen')
  })
})
