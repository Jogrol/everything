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
  // Alles staat meteen op de lijst; het opslaan gaat tegelijk, niet om de beurt
  const touched = entries.flatMap(({ name, quantity }): Promise<ShoppingItem>[] => {
    if (!name) return []
    db.touch(name)
    const existing = db.items().find((i) => i.name.toLowerCase() === name.toLowerCase())
    if (existing) {
      const patch = { checked: false, checked_at: null, quantity: quantity ?? existing.quantity }
      return [db.update(existing.id, patch).then(() => ({ ...existing, ...patch }))]
    }
    return [
      db.insert({
        name,
        quantity,
        category: db.knownCategory(name) ?? categorize(name),
        checked: false,
        not_at_jumbo: false,
      }),
    ]
  })
  return [...new Map((await Promise.all(touched)).map((i) => [i.id, i])).values()]
}
