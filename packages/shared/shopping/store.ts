import { useEffect, useMemo } from 'react'
import { getCollection } from '../lib/collection'
import { difference, restore } from '../lib/remote'
import { useSession } from '../lib/session'
import { useStore } from '../lib/store'
import { toastUndo } from '../lib/toast'
import { categories, normalize, orderedCategories, parseItem, type CategoryId } from './categories'
import { putOnList, type Entry } from './list'
import { suggest } from './match'
import type { ShoppingItem } from './model'
import { describeItems, itemFields, relevantItems } from './notice'
import { candidates, loadPrefs, prefFor, prefs, productFor, products, setPrefCategory, touchPref } from './prefs'

export type { ShoppingItem }
export type Shopping = ReturnType<typeof useShopping>

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))
const known = new Set<string>(categories.map((c) => c.id))

export function useShopping() {
  const { household } = useSession()
  const hid = household?.id ?? ''
  const col = getCollection<ShoppingItem>('shopping_items', hid)
  const items = useStore(col.items)
  const loading = useStore(col.loading)
  const missing = useStore(col.missing)
  useStore(prefs)
  useStore(products)
  useEffect(() => void loadPrefs(hid), [hid])

  const open = useMemo(() => items.filter((i) => !i.checked), [items])
  const checked = useMemo(
    () => items.filter((i) => i.checked).sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? '')),
    [items],
  )
  const order = orderedCategories(household?.category_order)
  const listed = () => new Set(open.map((i) => normalize(i.name)))

  function put(entries: Entry[]) {
    return putOnList(
      {
        items: col.items.get,
        insert: col.insert,
        update: col.update,
        knownCategory: (name) => prefFor(name)?.category ?? productFor(name)?.category ?? null,
        touch: (name) => void touchPref(hid, name),
      },
      entries,
    )
  }

  return {
    ...col,
    householdId: hid,
    /** De lijst van dit moment, ook na een `await`. */
    stored: col.items.get,
    items,
    loading,
    missing,
    open,
    checked,
    order,
    groupItems: (list: ShoppingItem[]) =>
      order
        .map((c) => ({ ...c, items: list.filter((i) => (known.has(i.category) ? i.category : 'overig') === c.id) }))
        .filter((g) => g.items.length),
    suggestions(limit = 6) {
      const on = listed()
      return candidates()
        .filter((c) => !on.has(normalize(c.name)))
        .sort((a, b) => b.uses - a.uses)
        .slice(0, limit)
        .map((c) => c.name)
    },
    autofill: (text: string) =>
      suggest(parseItem(text).name, candidates(), listed()).map((c) => ({ name: c.name, product: productFor(c.name) })),
    addFromText: (text: string) => put([parseItem(text)]),
    /**
     * Vanuit een recept: eerst verse gegevens, zodat niets dubbel op de lijst komt, maar niet eindeloos wachten.
     * `later`: er is geen bereik, dus het gaat pas straks naar de lijst.
     */
    async addMany(entries: Entry[]) {
      await Promise.race([Promise.all([loadPrefs(hid), col.refresh()]), pause(3000)])
      await Promise.race([put(entries), pause(3000)])
      return { count: new Set(entries.map((e) => e.name.toLowerCase())).size, later: col.waiting.get() > 0 }
    },
    setChecked: (id: string, value: boolean) => col.update(id, { checked: value, checked_at: value ? new Date().toISOString() : null }),
    async setCategory(item: ShoppingItem, category: CategoryId) {
      await Promise.all([col.update(item.id, { category }), setPrefCategory(hid, item.name, category)])
    },
  }
}

/** Laat zien wat Claude, Recepten, Thuis of een andere telefoon op de lijst veranderde. */
export function useShoppingNotices() {
  const { household } = useSession()
  const hid = household?.id ?? ''
  useEffect(() => {
    const col = getCollection<ShoppingItem>('shopping_items', hid)
    return col.onRemote((before, after) => {
      const changes = relevantItems(difference(before, after, itemFields))
      const text = describeItems(changes)
      if (text) toastUndo(text, () => restore(col, changes, itemFields), 9000)
    })
  }, [hid])
}
