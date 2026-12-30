import { describe, expect, it } from 'vitest'
import { putOnList, type ListDb } from '../packages/shared/shopping/list'
import type { ShoppingItem } from '../packages/shared/shopping/model'

function fakeDb(start: Partial<ShoppingItem>[] = []) {
  let rows = start.map((r, i) => ({ id: `oud-${i}`, checked: false, quantity: null, ...r })) as ShoppingItem[]
  const db: ListDb = {
    items: () => rows,
    async insert(values) {
      const row = { ...values, id: `nieuw-${rows.length}` } as ShoppingItem
      rows = [...rows, row]
      return row
    },
    async update(id, patch) {
      rows = rows.map((r) => (r.id === id ? { ...r, ...patch } : r))
    },
    knownCategory: (name) => (name === 'Kaneel' ? 'snacks' : null),
    touch() {},
  }
  return { db, rows: () => rows }
}

describe('putOnList', () => {
  it('deelt nieuwe items in, met een eerder gekozen afdeling als die er is', async () => {
    const { db, rows } = fakeDb()
    await putOnList(db, [{ name: 'Bananen', quantity: '3' }, { name: 'Kaneel', quantity: null }])
    expect(rows().map((r) => [r.name, r.quantity, r.category])).toEqual([
      ['Bananen', '3', 'groente-fruit'],
      ['Kaneel', null, 'snacks'],
    ])
  })

  it('haalt een afgevinkt item terug in plaats van een tweede te maken', async () => {
    const { db, rows } = fakeDb([{ name: 'Melk', quantity: '2', checked: true }])
    const put = await putOnList(db, [{ name: 'melk', quantity: null }])
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toMatchObject({ checked: false, quantity: '2' })
    expect(put).toHaveLength(1)
  })

  it('telt een ingrediënt dat twee keer in een recept staat als één item', async () => {
    const { db, rows } = fakeDb()
    const put = await putOnList(db, [{ name: 'Ui', quantity: '1' }, { name: 'Ui', quantity: '2' }])
    expect(put).toHaveLength(1)
    expect(rows()).toMatchObject([{ name: 'Ui', quantity: '2' }])
  })
})
