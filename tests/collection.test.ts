import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Row {
  id: string
  household_id: string
  created_at: string
  checked: boolean
}
const server = { rows: [] as Row[], fail: null as { message: string } | null, session: true, asked: [] as string[] }
const shown = { get: () => null }
const toast = vi.fn()

vi.mock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }))
vi.mock('../packages/shared/lib/toast', () => ({ toast: (...a: unknown[]) => toast(...a), currentToast: shown }))
vi.mock('../packages/shared/lib/platform', () => ({
  onActive: () => () => {},
  isOffline: (e: { message: string }) => /network|fetch failed/i.test(e.message),
}))
vi.mock('../packages/shared/lib/supabase', () => {
  const answer = (what: string, change?: () => void) => ({
    abortSignal: () => {
      server.asked.push(what)
      // Het antwoord hoort bij het moment van vragen
      const now = { data: server.fail ? null : server.rows, error: server.fail, status: server.fail ? 400 : 200 }
      if (!server.fail) change?.()
      return new Promise<typeof now>((done) => setTimeout(() => done(now), 5))
    },
  })
  const channel = { on: () => channel, subscribe: () => channel }
  return {
    supabase: {
      auth: { getSession: async () => ({ data: { session: server.session ? {} : null } }) },
      channel: () => channel,
      removeAllChannels: () => {},
      from: () => ({
        select: () => ({ eq: () => ({ order: () => answer('haal') }) }),
        insert: (row: Row) => answer(`erbij ${row.id}`, () => (server.rows = [...server.rows, row])),
        update: (patch: Partial<Row>) => ({ eq: (_: string, id: string) => answer(`wijzig ${id} ${patch.checked}`, () => (server.rows = server.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))) }),
        delete: () => ({ in: (_: string, ids: string[]) => answer(`weg ${ids}`, () => (server.rows = server.rows.filter((r) => !ids.includes(r.id)))) }),
      }),
    },
  }
})

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
})
const row = (id: string): Row => ({ id, household_id: 'h', created_at: `2026-01-0${id}`, checked: false })

describe('gedeelde lijst', () => {
  beforeEach(() => {
    store.clear()
    toast.mockClear()
    server.rows = [row('1'), row('2')]
    server.fail = null
    server.session = true
    server.asked = []
  })
  async function open() {
    const { getCollection, resetCollections } = await import('../packages/shared/lib/collection')
    resetCollections()
    const list = getCollection<Row>('t', 'h')
    await list.refresh()
    return list
  }

  it('zegt niet dat de lijst leeg is als laden nog nooit lukte', async () => {
    server.fail = { message: 'FetchError: fetch failed: Unable to resolve host' }
    const list = await open()
    expect(list.missing.get()).toBe(true)
    expect(list.loading.get()).toBe(false)
    server.fail = null
    await list.refresh()
    expect(list.missing.get()).toBe(false)
    // Met een kopie van een vorige keer is er wel iets om te laten zien
    server.fail = { message: 'FetchError: fetch failed: Unable to resolve host' }
    const again = await open()
    expect(again.missing.get()).toBe(false)
    expect(again.items.get()).toHaveLength(2)
  })

  const offline = { message: 'FetchError: fetch failed: Unable to resolve host' }
  const ticked = (rows: Row[]) => rows.map((r) => r.checked)

  it('houdt zonder bereik elke wijziging vast en verstuurt ze op volgorde als het weer kan', async () => {
    const list = await open()
    server.fail = offline
    await Promise.all([list.update('1', { checked: true }), list.update('2', { checked: true })])
    await list.update('1', { checked: false })
    await list.update('1', { checked: true })
    expect(ticked(list.items.get())).toEqual([true, true])
    expect(ticked(server.rows)).toEqual([false, false])
    expect(list.waiting.get()).toBe(4)
    expect(toast).toHaveBeenCalledOnce()
    expect(toast).toHaveBeenCalledWith('Geen bereik. Dit wordt later verstuurd.')
    server.fail = null
    await list.refresh()
    expect(ticked(server.rows)).toEqual([true, true])
    expect(ticked(list.items.get())).toEqual([true, true])
    expect(list.waiting.get()).toBe(0)
  })
  it('weet na een herstart nog wat er verstuurd moet worden, en laat zien wat anderen intussen deden', async () => {
    const before = await open()
    server.fail = offline
    await before.update('1', { checked: true })
    await before.remove('2')
    const added = await before.insert({ checked: false })
    server.rows = [...server.rows, row('3')]
    server.fail = null
    const list = await open()
    expect(server.rows.map((r) => r.id)).toEqual(['1', '3', added.id])
    expect(list.items.get().map((r) => [r.id, r.checked])).toEqual([['1', true], ['3', false], [added.id, false]])
  })
  it('noemt de bestaande lijst niet nieuw als er iets bij kwam voordat hij ooit geladen was', async () => {
    server.fail = offline
    const before = await open()
    const added = await before.insert({ checked: false })
    const { getCollection, resetCollections } = await import('../packages/shared/lib/collection')
    resetCollections()
    const list = getCollection<Row>('t', 'h')
    expect(list.items.get().map((r) => r.id)).toEqual([added.id])
    const heard = vi.fn()
    list.onRemote(heard)
    server.fail = null
    await list.refresh()
    expect(list.items.get().map((r) => r.id)).toEqual(['1', '2', added.id])
    expect(heard).not.toHaveBeenCalled()
  })
  it('zet niets twee keer neer als alleen het antwoord wegviel', async () => {
    const list = await open()
    server.fail = offline
    const added = await list.insert({ checked: false })
    server.fail = { message: 'duplicate key value violates unique constraint "t_pkey"', code: '23505' } as never
    await list.refresh()
    expect(list.items.get().some((r) => r.id === added.id)).toBe(true)
    expect(toast).not.toHaveBeenCalledWith('Opslaan mislukt.')
  })
  it('wacht met versturen en laden zolang de login niet geldig is', async () => {
    const list = await open()
    server.session = false
    server.asked = []
    await list.update('1', { checked: true })
    server.rows = []
    await list.refresh()
    expect(server.asked).toEqual([])
    expect(ticked(list.items.get())).toEqual([true, false])
  })
  it('verstuurt twee tikken op hetzelfde na elkaar', async () => {
    const list = await open()
    server.asked = []
    await Promise.all([list.update('1', { checked: true }), list.update('1', { checked: false })])
    expect(server.asked).toEqual(['wijzig 1 true', 'wijzig 1 false'])
    expect(ticked(server.rows)).toEqual([false, false])
  })
  it('houdt dezelfde regels vast als er niets veranderde, en laadt niet vaker dan nodig', async () => {
    const list = await open()
    const before = list.items.get()
    server.rows = server.rows.map((r) => ({ ...r }))
    server.asked = []
    await Promise.all([list.refresh(), list.refresh(), list.refresh()])
    expect(server.asked).toEqual(['haal', 'haal'])
    expect(list.items.get()).toBe(before)
    server.rows = [server.rows[0]!, { ...server.rows[1]!, checked: true }]
    await list.refresh()
    expect(list.items.get()[0]).toBe(before[0])
    expect(list.items.get()[1]!.checked).toBe(true)
  })
  it('zet terug wat niet verwijderd kon worden, op de oude plek', async () => {
    const list = await open()
    server.fail = { message: 'nee' }
    await list.remove('1')
    expect(list.items.get().map((r) => r.id)).toEqual(['1', '2'])
  })
  it('laat een verse momentopname een lopende wijziging niet overschrijven', async () => {
    const list = await open()
    const loading = list.refresh()
    const saving = list.update('1', { checked: true })
    await Promise.all([loading, saving])
    expect(list.items.get()[0]?.checked).toBe(true)
  })
  it('opent met de bewaarde kopie als laden niet lukt', async () => {
    await open()
    server.fail = offline
    expect((await open()).items.get()).toHaveLength(2)
    expect(toast).not.toHaveBeenCalled()
  })
})
