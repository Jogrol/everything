import { expect, it, vi } from 'vitest'
import { difference, restore } from '../packages/shared/lib/remote'

const row = (id: string, name: string, extra: unknown = null) => ({ id, household_id: 'h', created_at: '', name, extra })
const fields = ['name', 'extra'] as const

it('vindt nieuw, weg en gewijzigd, en zet precies dat terug', () => {
  const before = [row('a', 'A'), row('b', 'B'), row('c', 'C', { x: 1, y: [2] })]
  const after = [row('a', 'A2'), row('c', 'C', { y: [2], x: 1 }), row('d', 'D')]
  const d = difference(before, after, fields)
  expect([d.added.map((r) => r.id), d.removed.map((r) => r.id), d.changed.map((c) => c.after.id)]).toEqual([['d'], ['b'], ['a']])

  const col = { insert: vi.fn(), update: vi.fn(), remove: vi.fn() }
  restore(col, d, fields)
  expect(col.remove).toHaveBeenCalledWith(['d'])
  expect(col.insert).toHaveBeenCalledWith(before[1])
  expect(col.update.mock.calls).toEqual([['a', { name: 'A', extra: null }]])
})
