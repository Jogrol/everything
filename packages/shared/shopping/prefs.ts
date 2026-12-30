import { onActive } from '../lib/platform'
import { createStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { itemKey } from './categories'

export interface ItemPref {
  item_key: string
  name: string
  category: string | null
  uses: number
}

export interface LinkedProduct {
  item_key: string
  title: string
  image: string | null
  category: string | null
}

const CACHE = 'thuis:item-prefs'

/** Wat dit huishouden vaker koopt, op welke afdeling, en welk Jumbo-product erbij hoort. */
export const prefs = createStore<ItemPref[]>([])
export const products = createStore<LinkedProduct[]>([])
let loadedFor = ''
let current = ''

onActive(() => {
  if (!current) return
  loadedFor = ''
  loadPrefs(current)
})

export async function loadPrefs(householdId: string) {
  if (loadedFor === householdId) return
  if (current !== householdId) {
    prefs.set([])
    products.set([])
  }
  loadedFor = householdId
  current = householdId
  const key = `${CACHE}:${householdId}`
  try {
    const cached = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Array.isArray(cached?.prefs) && Array.isArray(cached?.products)) {
      prefs.set(cached.prefs)
      products.set(cached.products)
    }
  } catch {
    localStorage.removeItem(key)
  }
  if (!supabase) return
  const [p, j] = await Promise.all([
    supabase.from('shopping_item_prefs').select('item_key, name, category, uses').eq('household_id', householdId),
    supabase.from('jumbo_products').select('item_key, title, image, category').eq('household_id', householdId),
  ])
  if (current !== householdId) return
  if (p.error || j.error) {
    loadedFor = ''
    return
  }
  prefs.set(p.data)
  products.set(j.data)
  localStorage.setItem(key, JSON.stringify({ prefs: p.data, products: j.data }))
}

export function forgetPrefs() {
  current = loadedFor = ''
  prefs.set([])
  products.set([])
}

export const prefFor = (name: string) => prefs.get().find((p) => p.item_key === itemKey(name)) ?? null
export const productFor = (name: string) => products.get().find((p) => p.item_key === itemKey(name)) ?? null

export function candidates(): ItemPref[] {
  const byKey = new Map<string, ItemPref>()
  for (const { item_key } of products.get()) {
    byKey.set(item_key, { item_key, name: item_key.charAt(0).toUpperCase() + item_key.slice(1), category: null, uses: 0 })
  }
  for (const p of prefs.get()) byKey.set(p.item_key, p)
  return [...byKey.values()]
}

const change = (name: string, patch: (p: ItemPref) => ItemPref) =>
  prefs.set((now) => {
    const key = itemKey(name)
    return now.some((p) => p.item_key === key)
      ? now.map((p) => (p.item_key === key ? patch(p) : p))
      : [...now, patch({ item_key: key, name, category: null, uses: 0 })]
  })

export async function touchPref(householdId: string, name: string) {
  change(name, (p) => ({ ...p, uses: p.uses + 1 }))
  await supabase?.rpc('touch_item_pref', { p_household_id: householdId, p_name: name })
}

export async function setPrefCategory(householdId: string, name: string, category: string) {
  change(name, (p) => ({ ...p, category }))
  await supabase?.rpc('set_item_category', { p_household_id: householdId, p_name: name, p_category: category })
}
