import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Row { id: string; household_id: string; created_at: string; done: boolean }
type State = { rijen?: { id: string; t: string; af: boolean }[]; aantal?: number; wacht?: { id: string; af: boolean }[]; van?: string }

const h = vi.hoisted(() => ({ task: async () => {}, rows: [] as unknown[], fail: false, at: 0, shown: null as unknown, during: null as null | (() => void) }))
vi.mock('../packages/samen', () => ({ samen: {} }))
vi.mock('react-native', () => ({ AppState: { addEventListener: () => {} } }))
vi.mock('expo-background-task', () => ({ registerTaskAsync: async () => {}, BackgroundTaskResult: { Success: 1, Failed: 2 } }))
vi.mock('expo-task-manager', () => ({ defineTask: (_: string, run: () => Promise<void>) => void (h.task = run) }))
vi.mock('../packages/shared/lib/log', () => ({ record: () => {} }))
vi.mock('../packages/shared/lib/supabase', () => ({ isDemo: false }))
vi.mock('../packages/shared/lib/session', () => ({
  initSession: async () => {},
  followLogin: async () => {},
  session: { get: () => ({ userId: 'u', household: { id: 'h' } }), subscribe: () => () => {} },
}))
vi.mock('../packages/shared/lib/collection', () => ({
  getCollection: () => ({
    items: { get: () => h.rows, subscribe: () => () => {} },
    fetched: { get: () => h.at, subscribe: () => () => {} },
    refresh: async () => void (h.fail || h.at++),
    update: async (id: string, patch: object) => {
      h.during?.()
      if (!h.fail) h.rows = (h.rows as Row[]).map((r) => (r.id === id ? { ...r, ...patch } : r))
    },
  }),
}))
const memory = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) })

import { feedWidgets } from '../packages/shared/lib/feedWidgets'

const shown = () => h.shown as State
/** Wat de widget zelf doet bij een tik: zie Lijst.tsx. */
const tap = (id: string) => {
  const s = shown()
  const af = !s.rijen!.find((r) => r.id === id)!.af
  h.shown = { ...s, rijen: s.rijen!.map((r) => (r.id === id ? { ...r, af } : r)), aantal: s.aantal! + (af ? -1 : 1), wacht: [...s.wacht!.filter((w) => w.id !== id), { id, af }] }
}
const row = (id: string): Row => ({ id, household_id: 'h', created_at: id, done: false })

feedWidgets<Row>({
  table: 'todos',
  draw: async () => {},
  list: {
    widget: { name: 'x', state: () => h.shown, show: async (s: unknown) => void (h.shown = s) } as never,
    state: (rows, show) => {
      const open = rows.filter((r) => !r.done)
      const kept = show.flatMap((id) => rows.find((r) => r.id === id) ?? [])
      return { titel: 'Te doen', aantal: open.length, rijen: [...kept, ...open.filter((r) => !show.includes(r.id))].slice(0, 3).map((r) => ({ id: r.id, t: r.id, af: r.done })) }
    },
    isDone: (r) => r.done,
    setDone: (done) => ({ done }),
  },
})
const ids = () => shown().rijen!.map((r) => r.id + (r.af ? '*' : ''))

beforeEach(async () => {
  Object.assign(h, { rows: ['a', 'b', 'c', 'd'].map(row), fail: false, shown: null, during: null })
  await h.task()
})

describe('afvinken in een widget', () => {
  it('bewaart een tik en laat de regel nog één ronde staan', async () => {
    tap('a')
    await h.task()
    expect((h.rows as Row[])[0]!.done).toBe(true)
    expect(ids()).toEqual(['a*', 'b', 'c'])
    expect(shown()).toMatchObject({ aantal: 3, wacht: [] })
    await h.task()
    expect(ids()).toEqual(['b', 'c', 'd'])
  })
  it('zet terug met een tweede tik', async () => {
    tap('a')
    await h.task()
    tap('a')
    await h.task()
    expect((h.rows as Row[])[0]!.done).toBe(false)
    expect(ids()).toEqual(['a', 'b', 'c'])
    expect(shown().aantal).toBe(4)
  })
  it('bewaart zonder bereik de tik voor later, en zegt van wanneer de lijst is', async () => {
    h.fail = true
    tap('b')
    await h.task()
    expect(ids()).toEqual(['a', 'b*', 'c'])
    expect(shown()).toMatchObject({ aantal: 3, wacht: [{ id: 'b', af: true }] })
    expect(shown().van).toMatch(/^\d\d:\d\d$/)
    h.fail = false
    await h.task()
    expect((h.rows as Row[])[1]!.done).toBe(true)
    expect(shown()).toMatchObject({ aantal: 3, wacht: [] })
    expect(shown().van).toBeUndefined()
  })
  it('verliest geen tik die binnenkomt terwijl de vorige wordt bewaard', async () => {
    tap('a')
    h.during = () => {
      h.during = null
      tap('b')
    }
    await h.task()
    expect(ids()).toEqual(['a*', 'b*', 'c'])
    expect(shown()).toMatchObject({ aantal: 2, wacht: [{ id: 'b', af: true }] })
    await h.task()
    expect((h.rows as Row[]).filter((r) => r.done).map((r) => r.id)).toEqual(['a', 'b'])
  })
})
