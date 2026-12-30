import { ref } from 'vue'
import { supabase } from '../lib/supabase'
import { itemKey, normalize } from './categories'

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
const HISTORY_KEY = 'thuis:shopping-history'

const prefs = ref<ItemPref[]>([])
const products = ref<LinkedProduct[]>([])
let loadedFor = ''
let current = ''

function readLegacyHistory(): ItemPref[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '{}')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
    return Object.entries(raw as Record<string, unknown>).flatMap(([name, uses]) =>
      typeof uses === 'number' && name.trim()
        ? [{ item_key: normalize(name), name, category: null, uses }]
        : [],
    )
  } catch {
    return []
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !supabase || !current) return
  loadedFor = ''
  loadPrefs(current)
})

export async function loadPrefs(householdId: string) {
  if (loadedFor === householdId) return
  if (current && current !== householdId) {
    prefs.value = []
    products.value = []
  }
  loadedFor = householdId
  current = householdId
  try {
    const cached = JSON.parse(localStorage.getItem(`${CACHE}:${householdId}`) ?? 'null')
    if (cached && Array.isArray(cached.prefs) && Array.isArray(cached.products)) {
      prefs.value = cached.prefs
      products.value = cached.products
    }
  } catch {
    localStorage.removeItem(`${CACHE}:${householdId}`)
  }
  if (!supabase) {
    prefs.value = readLegacyHistory()
    return
  }
  const [p, j] = await Promise.all([
    supabase.from('shopping_item_prefs').select('item_key, name, category, uses').eq('household_id', householdId),
    supabase.from('jumbo_products').select('item_key, title, image, category').eq('household_id', householdId),
  ])
  if (p.error || j.error) {
    loadedFor = ''
    return
  }
  prefs.value = p.data
  products.value = j.data
  localStorage.setItem(`${CACHE}:${householdId}`, JSON.stringify({ prefs: prefs.value, products: products.value }))
}

export function usePrefs() {
  const prefFor = (name: string) => prefs.value.find((p) => p.item_key === itemKey(name)) ?? null
  const productFor = (name: string) => products.value.find((p) => p.item_key === itemKey(name)) ?? null

  function candidates(): ItemPref[] {
    const byKey = new Map<string, ItemPref>()
    for (const p of readLegacyHistory()) byKey.set(itemKey(p.name), { ...p, item_key: itemKey(p.name) })
    for (const p of products.value) {
      if (!byKey.has(p.item_key)) byKey.set(p.item_key, { item_key: p.item_key, name: p.item_key.charAt(0).toUpperCase() + p.item_key.slice(1), category: null, uses: 0 })
    }
    for (const p of prefs.value) {
      const legacy = byKey.get(p.item_key)
      byKey.set(p.item_key, { ...p, uses: p.uses + (legacy?.uses ?? 0) })
    }
    return [...byKey.values()]
  }

  async function touch(householdId: string, name: string) {
    const key = itemKey(name)
    const existing = prefs.value.find((p) => p.item_key === key)
    prefs.value = existing
      ? prefs.value.map((p) => (p.item_key === key ? { ...p, uses: p.uses + 1 } : p))
      : [...prefs.value, { item_key: key, name, category: null, uses: 1 }]
    await supabase?.rpc('touch_item_pref', { p_household_id: householdId, p_name: name })
  }

  async function setCategory(householdId: string, name: string, category: string) {
    const key = itemKey(name)
    const existing = prefs.value.find((p) => p.item_key === key)
    prefs.value = existing
      ? prefs.value.map((p) => (p.item_key === key ? { ...p, category } : p))
      : [...prefs.value, { item_key: key, name, category, uses: 0 }]
    await supabase?.rpc('set_item_category', { p_household_id: householdId, p_name: name, p_category: category })
  }

  return { prefs, products, prefFor, productFor, candidates, touch, setCategory }
}
