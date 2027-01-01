import type { Product, Shop } from '@mini/shared/shopping/basket'

/** Verzonnen Jumbo voor als de app zonder Thuis-gegevens draait. */
const stock: Record<string, [string, string, number][]> = {
  bananen: [['Bananen', '5 stuks', 169], ['Biologische bananen', '5 stuks', 219]],
  komkommer: [['Komkommer', 'per stuk', 99]],
  'halfvolle melk': [['Halfvolle melk', '1 l', 129], ['Halfvolle melk', '2 l', 235], ['Biologische halfvolle melk', '1 l', 159]],
  'griekse yoghurt': [['Yoghurt Griekse stijl', '1 kg', 249], ['Griekse yoghurt 0%', '500 g', 199]],
  volkorenbrood: [['Volkorenbrood heel', '800 g', 215], ['Volkorenbrood half', '400 g', 129]],
  pasta: [['Penne rigate', '500 g', 109], ['Spaghetti', '500 g', 99]],
}
const all = Object.values(stock).flat()
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const product = ([title, size, cents]: [string, string, number]): Product => ({ sku: `${title} ${size}`, title, size, cents, image: null, category: null })

export const demoJumbo: Shop & { loggedIn: (ms?: number) => Promise<boolean>; bought: () => Promise<Product[]> } = {
  loggedIn: async () => true,
  bought: async () => [product(stock.pasta[1])],
  async search(terms) {
    await pause(500)
    const q = terms.toLowerCase().trim()
    return (stock[q] ?? all.filter(([t]) => t.toLowerCase().includes(q))).map(product)
  },
  async add(lines) {
    await pause(300)
    return lines.map((l) => ({ sku: l.sku, id: `demo-${l.sku}` }))
  },
  remove: () => pause(200).then(() => {}),
}
