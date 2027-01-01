import { itemKey } from './categories'
import type { ShoppingItem } from './model'
import { packsForAmount, rank, searchTerms } from './rank'

/** Een product zoals Jumbo het verkoopt. */
export interface Product {
  sku: string
  title: string
  image: string | null
  /** Bijvoorbeeld "500 g"; ontbreekt als Jumbo het niet meegeeft. */
  size: string | null
  cents: number | null
  category: string | null
  brand?: string | null
}

/** Wat er voor één boodschap in het Jumbo-mandje ligt. */
export interface Placed extends Product {
  count: number
  /** Hoeveelheid op de lijst waar dit aantal bij hoort. */
  asked: string | null
  /** Regel in het mandje van Jumbo. Zonder regel legde de site van Jumbo het zelf erin en kan alleen die het aanpassen. */
  lineId: string | null
}
/** Per boodschap: het product, of null als er niets gevonden is. */
export type Basket = Record<string, Placed | null>

export interface Line {
  id: string
  sku: string
}
export interface Shop {
  search: (terms: string) => Promise<Product[]>
  add: (lines: { sku: string; quantity: number }[]) => Promise<Line[]>
  remove: (lineIds: string[]) => Promise<void>
}

/** Jumbo antwoordde, maar weigerde het verzoek. Iets anders dan geen verbinding. */
export class Refused extends Error {}

const PACKS = /^(\d+)\s*(st|stuks?|pak|pakken|zak|zakken|bak|bakjes?|blik|blikken|fles|flessen|pot|potten)?$/i

/** Hoeveel verpakkingen er nodig zijn: "2" is twee stuks, "500 g" is twee pakken van 300 g en 3 eieren is één doosje van 10. */
export function packsFor(quantity: string | null, product: Pick<Product, 'title' | 'size'>): number {
  const m = quantity?.trim().match(PACKS)
  if (!m) return Math.min(packsForAmount(quantity, product) ?? 1, 20)
  const wanted = Number(m[1])
  const inside = m[2] && !/^st/i.test(m[2]) ? null : `${product.title} ${product.size ?? ''}`.match(/(\d+)\s*(?:stuks|st\b)/i)
  const packs = inside && Number(inside[1]) > 0 ? Math.ceil(wanted / Number(inside[1])) : wanted
  return Math.min(Math.max(packs, 1), 20)
}

/** Boodschappen die nog naar Jumbo moeten. */
export const waiting = (items: ShoppingItem[], basket: Basket) => items.filter((i) => !i.checked && !i.not_at_jumbo && !(i.id in basket))

/** Ligt er al in, maar op de lijst staat nu een andere hoeveelheid. */
export const outdated = (items: ShoppingItem[], basket: Basket) =>
  items.filter((i) => {
    const p = basket[i.id]
    return !i.checked && !!p?.lineId && p.asked !== i.quantity
  })

const countOf = (basket: Basket, sku: string) => Object.values(basket).reduce((n, p) => n + (p?.sku === sku ? p.count : 0), 0)
const lineOf = (basket: Basket, sku: string) => Object.values(basket).find((p) => p?.sku === sku && p.lineId)?.lineId ?? null

export const total = (basket: Basket) => Object.values(basket).reduce((n, p) => n + (p?.cents ?? 0) * (p?.count ?? 0), 0)

/** Wat Jumbo voor deze boodschap heeft, het beste eerst. */
export async function searchFor(shop: Pick<Shop, 'search'>, item: Pick<ShoppingItem, 'name' | 'quantity'> & { category?: string | null }, bought: Product[]) {
  const terms = searchTerms(item.name)
  let found = await shop.search(terms)
  if (!found.length && terms !== item.name) found = await shop.search(item.name)
  return rank({ name: item.name, quantity: item.quantity, category: item.category ?? null }, found, bought)
}

/** Zoekt per boodschap een product: eerst wat je zelf koos, anders het beste wat Jumbo vindt. `bought` is wat je er vaker kocht. */
export async function match(shop: Shop, items: ShoppingItem[], chosen: Map<string, Product>, onFound: (id: string, placed: Placed | null) => void, bought: Product[] = []) {
  const queue = [...items]
  const found: Basket = {}
  const work = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      let product = chosen.get(itemKey(item.name)) ?? null
      if (!product) {
        try {
          product = (await searchFor(shop, item, bought))[0] ?? null
        } catch (e) {
          queue.length = 0
          throw e
        }
      }
      found[item.id] = product && { ...product, count: packsFor(item.quantity, product), asked: item.quantity, lineId: null }
      onFound(item.id, found[item.id]!)
    }
  }
  // Drie tegelijk, zodat Jumbo niet overspoeld wordt
  await Promise.all([work(), work(), work()])
  return found
}

/** Legt gevonden producten in het mandje. Wat Jumbo weigert, komt terug als null. */
export async function place(shop: Shop, before: Basket, found: Basket): Promise<Basket> {
  const counts = new Map<string, number>()
  for (const p of Object.values(found)) if (p) counts.set(p.sku, (counts.get(p.sku) ?? 0) + p.count)
  const wanted = [...counts].map(([sku, quantity]) => ({ sku, quantity }))
  if (!wanted.length) return { ...before, ...found }

  let lines: Line[]
  try {
    lines = await shop.add(wanted)
  } catch (e) {
    if (!(e instanceof Refused) || wanted.length === 1) throw e
    // Eén product dat niet kan houdt de rest niet tegen
    lines = []
    let last: unknown = e
    for (const line of wanted) {
      try {
        lines.push(...(await shop.add([line])))
      } catch (e) {
        if (!(e instanceof Refused)) throw e
        last = e
      }
    }
    if (!lines.length) throw last
  }
  const ids = new Map(lines.map((l) => [l.sku, l.id]))
  const after: Basket = { ...before }
  for (const [id, p] of Object.entries(found)) {
    const lineId = p && ids.get(p.sku)
    after[id] = p && lineId ? { ...p, lineId } : null
  }
  // Lag hetzelfde product er al in, dan kan de regel een nieuw nummer hebben
  for (const [id, p] of Object.entries(after)) if (p && ids.has(p.sku)) after[id] = { ...p, lineId: ids.get(p.sku)! }
  return after
}

/**
 * Wisselt, verandert het aantal of haalt iets weg (`next` is null).
 * Twee boodschappen kunnen hetzelfde product delen; die regel bij Jumbo klopt daarna nog steeds.
 * `onRemoved` krijgt de stand zodra de oude regel weg is, zodat er niets kwijtraakt als het daarna misgaat.
 */
export async function change(shop: Shop, basket: Basket, id: string, next: Placed | null, onRemoved: (basket: Basket) => void): Promise<Basket> {
  const old = basket[id] ?? null
  const after: Basket = { ...basket }
  if (next) after[id] = { ...next, lineId: null }
  else delete after[id]

  for (const sku of new Set([old?.sku, next?.sku])) {
    if (!sku) continue
    const line = lineOf(basket, sku)
    if (line) {
      await shop.remove([line])
      onRemoved(Object.fromEntries(Object.entries(basket).filter(([, p]) => p?.sku !== sku)))
    }
    const quantity = countOf(after, sku)
    if (!quantity) continue
    const fresh = (await shop.add([{ sku, quantity }])).find((l) => l.sku === sku)?.id
    if (!fresh) throw new Refused('niet toegevoegd')
    for (const [key, p] of Object.entries(after)) if (p?.sku === sku) after[key] = { ...p, lineId: fresh }
  }
  return after
}
