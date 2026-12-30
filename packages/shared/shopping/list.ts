import { categorize } from './categories'
import type { ShoppingItem } from './model'

export interface Entry {
  name: string
  quantity: string | null
}

export interface ListDb {
  items: () => ShoppingItem[]
  insert: (values: Partial<ShoppingItem>) => Promise<ShoppingItem>
  update: (id: string, patch: Partial<ShoppingItem>) => Promise<void>
  knownCategory: (name: string) => string | null
  touch: (name: string) => void
}

/**
 * Zet items op de lijst. Staat de naam er al (ook afgevinkt), dan komt dat item terug
 * met de nieuwe hoeveelheid. Zelfde regels als `putOnList` in Thuis.
 */
export async function putOnList(db: ListDb, entries: Entry[]) {
  const touched: ShoppingItem[] = []
  for (const { name, quantity } of entries) {
    if (!name) continue
    db.touch(name)
    const existing = db.items().find((i) => i.name.toLowerCase() === name.toLowerCase())
    if (existing) {
      const patch = { checked: false, checked_at: null, quantity: quantity ?? existing.quantity }
      await db.update(existing.id, patch)
      touched.push({ ...existing, ...patch })
      continue
    }
    touched.push(
      await db.insert({
        name,
        quantity,
        category: db.knownCategory(name) ?? categorize(name),
        checked: false,
        not_at_jumbo: false,
      }),
    )
  }
  return [...new Map(touched.map((i) => [i.id, i])).values()]
}
