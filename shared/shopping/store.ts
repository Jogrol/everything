import { computed } from 'vue'
import { useCollection } from '../lib/collection'
import { useSession } from '../lib/session'
import { categories, normalize, orderedCategories, parseItem, type CategoryId } from './categories'
import { putOnList, type Entry } from './list'
import { suggest } from './match'
import type { ShoppingItem } from './model'
import { loadPrefs, usePrefs } from './prefs'

export type { ShoppingItem }

export function useShopping() {
  const { householdId, state } = useSession()
  const hid = householdId()
  const col = useCollection<ShoppingItem>('shopping_items', hid)
  const prefs = usePrefs()
  loadPrefs(hid)

  const open = computed(() => col.items.value.filter((i) => !i.checked))
  const checked = computed(() =>
    col.items.value.filter((i) => i.checked).sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? '')),
  )
  const order = computed(() => orderedCategories(state.household?.category_order))
  const known = new Set<string>(categories.map((c) => c.id))
  const groupItems = (items: ShoppingItem[]) =>
    order.value
      .map((c) => ({ ...c, items: items.filter((i) => (known.has(i.category) ? i.category : 'overig') === c.id) }))
      .filter((g) => g.items.length)

  function put(entries: Entry[]) {
    return putOnList(
      {
        items: () => col.items.value,
        insert: col.insert,
        update: col.update,
        knownCategory: (name) => prefs.prefFor(name)?.category ?? prefs.productFor(name)?.category ?? null,
        touch: (name) => void prefs.touch(hid, name),
      },
      entries,
    )
  }

  return {
    ...col,
    open,
    checked,
    order,
    groupItems,
    jumboCount: computed(() => open.value.filter((i) => !i.not_at_jumbo).length),
    suggestions(limit = 6) {
      const listed = new Set(open.value.map((i) => normalize(i.name)))
      return prefs
        .candidates()
        .filter((c) => !listed.has(normalize(c.name)))
        .sort((a, b) => b.uses - a.uses)
        .slice(0, limit)
        .map((c) => c.name)
    },
    autofill(text: string) {
      const listed = new Set(open.value.map((i) => normalize(i.name)))
      return suggest(parseItem(text).name, prefs.candidates(), listed).map((c) => ({
        name: c.name,
        product: prefs.productFor(c.name),
      }))
    },
    addFromText: (text: string) => put([parseItem(text)]),
    /** Vanuit een recept: eerst verse gegevens, zodat niets dubbel op de lijst komt. */
    async addMany(entries: Entry[]) {
      await Promise.all([loadPrefs(hid), col.refresh()])
      return put(entries)
    },
    setChecked: (id: string, value: boolean) =>
      col.update(id, { checked: value, checked_at: value ? new Date().toISOString() : null }),
    async setCategory(item: ShoppingItem, category: CategoryId) {
      await col.update(item.id, { category })
      await prefs.setCategory(hid, item.name, category)
    },
  }
}
