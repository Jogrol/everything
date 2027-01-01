import { supabase } from '@mini/shared/lib/supabase'
import type { Product } from '@mini/shared/shopping/basket'
import { categoryFromJumbo, itemKey } from '@mini/shared/shopping/categories'

/** Wat dit huishouden eerder koos, bewaard in Thuis. Loopt via dezelfde eenmalige code als het Jumbo-script van Thuis. */
interface HandoffItem {
  key: string
  name: string
  sku: string | null
  title: string | null
  image: string | null
  price_cents: number | null
}

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!r.ok) throw new Error(`Thuis: HTTP ${r.status}`)
  return (r.status === 204 ? undefined : await r.json()) as T
}

async function open(householdId: string) {
  const { data, error } = await supabase!.rpc('create_jumbo_handoff', { p_household_id: householdId })
  if (error || !data) throw error ?? new Error('geen code')
  return { code: data as string, items: await call<HandoffItem[]>('jumbo_handoff_items', { p_handoff: data }) }
}

export async function loadChosen(householdId: string): Promise<Map<string, Product>> {
  if (!supabase) return new Map()
  const { items } = await open(householdId)
  return new Map(
    items.flatMap((i) => (i.sku ? [[itemKey(i.name), { sku: i.sku, title: i.title ?? i.name, image: i.image, size: null, cents: i.price_cents, category: null }] as const] : [])),
  )
}

export async function saveChosen(householdId: string, name: string, product: Product) {
  if (!supabase) return
  const { code, items } = await open(householdId)
  await call('jumbo_save_choice', {
    p_handoff: code,
    p_item_key: items.find((i) => itemKey(i.name) === itemKey(name))?.key ?? itemKey(name),
    p_sku: product.sku,
    p_title: product.title,
    p_image: product.image,
    p_price_cents: product.cents,
    p_category: categoryFromJumbo(product.category),
  })
}
