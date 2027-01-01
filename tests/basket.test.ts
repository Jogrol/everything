import { describe, expect, it } from 'vitest'
import { change, match, outdated, packsFor, place, Refused, total, waiting, type Basket, type Product, type Shop } from '../packages/shared/shopping/basket'
import type { ShoppingItem } from '../packages/shared/shopping/model'

const product = (sku: string, cents = 100): Product => ({ sku, title: sku, image: null, size: null, cents, category: null })
const item = (id: string, name: string, quantity: string | null = null, extra = {}) => ({ id, name, quantity, checked: false, not_at_jumbo: false, ...extra }) as ShoppingItem

/** Mandje van Jumbo: toevoegen telt op bij wat er al ligt. */
function fakeShop(stock: Record<string, Product[]> = {}, refuse: string[] = []) {
  const cart = new Map<string, { id: string; quantity: number }>()
  let n = 0
  const shop: Shop = {
    search: async (terms) => stock[terms] ?? [],
    async add(lines) {
      if (lines.some((l) => refuse.includes(l.sku))) throw new Refused('nee')
      for (const l of lines) cart.set(l.sku, { id: cart.get(l.sku)?.id ?? `regel-${++n}`, quantity: (cart.get(l.sku)?.quantity ?? 0) + l.quantity })
      return [...cart].map(([sku, { id }]) => ({ sku, id }))
    },
    async remove(ids) {
      for (const [sku, l] of cart) if (ids.includes(l.id)) cart.delete(sku)
    },
  }
  return { shop, cart: () => Object.fromEntries([...cart].map(([sku, l]) => [sku, l.quantity])) }
}
const fill = async (shop: Shop, items: ShoppingItem[], before: Basket = {}, chosen = new Map<string, Product>()) => place(shop, before, await match(shop, waiting(items, before), chosen, () => {}))

describe('packsFor', () => {
  it('telt verpakkingen, geen grammen', () => {
    const p = { title: 'Halfvolle melk', size: '1 l' }
    expect([null, '2', '2 pakken', '500 g', '4 teen', '0', '99'].map((q) => packsFor(q, p))).toEqual([1, 2, 2, 1, 1, 1, 20])
  })
  it('rekent stuks om naar doosjes', () => {
    expect(packsFor('3', { title: 'Scharreleieren 10 Stuks', size: null })).toBe(1)
    expect(packsFor('12', { title: 'Scharreleieren', size: '10 stuks' })).toBe(2)
    expect(packsFor('2 pakken', { title: 'Eieren 10 stuks', size: null })).toBe(2)
  })
})

describe('mandje vullen', () => {
  const stock = { Melk: [product('melk', 129)], Kaas: [product('kaas', 400), product('kaas-oud', 500)] }

  it('legt alles er één keer in en meldt wat er niet is', async () => {
    const { shop, cart } = fakeShop(stock)
    const items = [item('a', 'Melk', '2'), item('b', 'Kaas'), item('c', 'Oregano'), item('d', 'Brood', null, { not_at_jumbo: true }), item('e', 'Pasta', null, { checked: true })]
    const basket = await fill(shop, items)
    expect(cart()).toEqual({ melk: 2, kaas: 1 })
    expect(basket.c).toBeNull()
    expect(Object.keys(basket)).toEqual(['a', 'b', 'c'])
    expect(total(basket)).toBe(658)
    expect(waiting(items, basket)).toEqual([])
  })

  it('voegt later alleen het nieuwe toe', async () => {
    const { shop, cart } = fakeShop(stock)
    const first = await fill(shop, [item('a', 'Melk')])
    await fill(shop, [item('a', 'Melk'), item('b', 'Kaas')], first)
    expect(cart()).toEqual({ melk: 1, kaas: 1 })
  })

  it('ziet dat de hoeveelheid op de lijst is veranderd', async () => {
    const { shop } = fakeShop(stock)
    const basket = await fill(shop, [item('a', 'Melk', '2'), item('b', 'Kaas')])
    expect(outdated([item('a', 'Melk', '3'), item('b', 'Kaas')], basket).map((i) => i.id)).toEqual(['a'])
  })

  it('kiest wat je eerder koos', async () => {
    const { shop, cart } = fakeShop(stock)
    await fill(shop, [item('b', 'KAAS')], {}, new Map([['kaas', product('kaas-oud')]]))
    expect(cart()).toEqual({ 'kaas-oud': 1 })
  })

  it('gaat door als Jumbo één product weigert', async () => {
    const { shop, cart } = fakeShop(stock, ['melk'])
    const basket = await fill(shop, [item('a', 'Melk'), item('b', 'Kaas')])
    expect(cart()).toEqual({ kaas: 1 })
    expect(basket.a).toBeNull()
  })

  it('meldt het als Jumbo alles weigert', async () => {
    const { shop } = fakeShop(stock, ['melk', 'kaas'])
    await expect(fill(shop, [item('a', 'Melk'), item('b', 'Kaas')])).rejects.toBeInstanceOf(Refused)
  })
})

describe('aanpassen', () => {
  const stock = { Melk: [product('melk')], 'Halfvolle melk': [product('melk')] }
  const start = async () => {
    const f = fakeShop(stock)
    return { ...f, basket: await fill(f.shop, [item('a', 'Melk', '2'), item('b', 'Halfvolle melk')]) }
  }

  it('zet het aantal, ook als twee boodschappen hetzelfde product delen', async () => {
    const { shop, cart, basket } = await start()
    expect(cart()).toEqual({ melk: 3 })
    const after = await change(shop, basket, 'a', { ...basket.a!, count: 4 }, () => {})
    expect(cart()).toEqual({ melk: 5 })
    expect(after.a!.lineId).toBe(after.b!.lineId)
  })

  it('wisselt en haalt weg zonder de ander te raken', async () => {
    const { shop, cart, basket } = await start()
    const swapped = await change(shop, basket, 'a', { ...product('vol'), count: 2, asked: null, lineId: null }, () => {})
    expect(cart()).toEqual({ melk: 1, vol: 2 })
    const gone = await change(shop, swapped, 'a', null, () => {})
    expect(cart()).toEqual({ melk: 1 })
    expect(Object.keys(gone)).toEqual(['b'])
  })

  it('weet wat er weg is als het halverwege misgaat', async () => {
    const { shop, basket } = await start()
    let left: Basket | null = null
    shop.add = async () => {
      throw new Error('Network request failed')
    }
    await expect(change(shop, basket, 'a', { ...basket.a!, count: 1 }, (b) => (left = b))).rejects.toThrow('Network')
    expect(left).toEqual({})
  })
})
