import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Row {
  id: string
  household_id: string
  created_at: string
  checked: boolean
}
const server = { rows: [] as Row[], fail: null as { message: string } | null }
const toast = vi.fn()

vi.mock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }))
vi.mock('../packages/shared/lib/toast', () => ({ toast: (...a: unknown[]) => toast(...a) }))
vi.mock('../packages/shared/lib/platform', () => ({
  onActive: () => () => {},
  isOffline: (e: { message: string }) => /network/i.test(e.message),
}))
vi.mock('../packages/shared/lib/supabase', () => {
  const answer = () => {
    // Het antwoord hoort bij het moment van vragen
    const now = { data: server.fail ? null : server.rows, error: server.fail }
    return new Promise<typeof now>((done) => setTimeout(() => done(now), 5))
  }
  const channel = { on: () => channel, subscribe: () => channel }
  return {
    supabase: {
      channel: () => channel,
      removeAllChannels: () => {},
      from: () => ({
        select: () => ({ eq: () => ({ order: answer }) }),
        insert: answer,
        update: () => ({ eq: answer }),
        delete: () => ({ in: answer }),
      }),
    },
  }
})

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
})
const row = (id: string): Row => ({ id, household_id: 'h', created_at: `2026-01-0${id}`, checked: false })

describe('gedeelde lijst', () => {
  beforeEach(() => {
    store.clear()
    toast.mockClear()
    server.rows = [row('1'), row('2')]
    server.fail = null
  })
  async function open() {
    const { getCollection, resetCollections } = await import('../packages/shared/lib/collection')
    resetCollections()
    const list = getCollection<Row>('t', 'h')
    await list.refresh()
    return list
  }

  it('draait zonder bereik elke mislukte wijziging apart terug', async () => {
    const list = await open()
    server.fail = { message: 'Network request failed' }
    await Promise.all([list.update('1', { checked: true }), list.update('2', { checked: true })])
    expect(list.items.get().map((r) => r.checked)).toEqual([false, false])
    expect(toast).toHaveBeenLastCalledWith('Je bent offline, dit is niet opgeslagen.')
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
    server.rows = [{ ...row('1'), checked: true }, row('2')]
    await Promise.all([loading, saving])
    expect(list.items.get()[0]?.checked).toBe(true)
  })
  it('opent met de bewaarde kopie als laden niet lukt', async () => {
    await open()
    server.fail = { message: 'Network request failed' }
    expect((await open()).items.get()).toHaveLength(2)
    expect(toast).not.toHaveBeenCalled()
  })
})
