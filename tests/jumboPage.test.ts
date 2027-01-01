import { describe, expect, it } from 'vitest'
import { fromJumbo, pageScript } from '../apps/boodschappen/src/jumbo/page'

/** Draait het script zoals in de pagina van Jumbo, met een nagemaakt antwoord. */
function page(answer: (op: string) => unknown, cookie = '') {
  const messages: Record<string, unknown>[] = []
  const asked: string[] = []
  const window: Record<string, any> = { ReactNativeWebView: { postMessage: (m: string) => messages.push(JSON.parse(m)) } }
  const fetch = async (url: string, init: { body?: string }) => {
    const op = init.body ? JSON.parse(init.body).operationName : new URL(url).searchParams.get('operationName')
    asked.push(op)
    return { status: 200, json: async () => answer(op) }
  }
  new Function('window', 'location', 'fetch', 'document', pageScript)(window, { origin: 'https://www.jumbo.com', pathname: '/' }, fetch, { cookie, querySelector: () => null })
  const last = async (id: string, op: string, arg: unknown = null) => {
    window.__mini(id, op, arg)
    await new Promise((r) => setTimeout(r, 5))
    return messages.filter((m) => m.id === id && !m.got).at(-1)
  }
  return { last, asked, messages }
}

describe('fromJumbo', () => {
  it('herkent Jumbo met en zonder slash, en niets anders', () => {
    const ok = ['https://www.jumbo.com', 'https://www.jumbo.com/', 'https://www.jumbo.com/mandje?x=1']
    const no = ['https://www.jumbo.com.evil.nl', 'https://login.jumbo.com', 'http://www.jumbo.com', 'null', '']
    expect(ok.map(fromJumbo)).toEqual([true, true, true])
    expect(no.map(fromJumbo)).toEqual(no.map(() => false))
  })
})

describe('pageScript', () => {
  it('zoekt, zonder advertenties en met de actieprijs', async () => {
    const products = [{ sku: 'x', sponsored: true }, { sku: '1', title: 'Melk', inAssortment: true, price: { price: 129, promoPrice: 99 } }]
    const { last } = page(() => ({ data: { searchProducts: { products } } }))
    expect((await last('a', 'search', 'melk'))!.value).toMatchObject([{ sku: '1', cents: 99 }])
  })
  it('voert een herhaalde vraag maar één keer uit', async () => {
    const { last, asked } = page(() => ({ data: { addBasketLines: { lines: [{ id: 'L1', sku: '1', quantity: 1 }] } } }))
    await last('a', 'add', [{ sku: '1', quantity: 1 }])
    await last('a', 'add', [{ sku: '1', quantity: 1 }])
    expect(asked).toEqual(['AddBasketItems'])
  })
  it('haalt alle bladzijden van eerder gekocht op', async () => {
    const page1 = Array.from({ length: 24 }, (_, i) => ({ product: { sku: `p${i}`, title: 'x', inAssortment: i > 0 } }))
    let n = 0
    const { last } = page(() => ({ data: { productListV2: { productsCount: 30, items: n++ ? [{ product: { sku: 'laatste', title: 'y', brand: 'B', inAssortment: true } }] : page1 } } }))
    const found = (await last('a', 'bought'))!.value as { sku: string }[]
    expect(found).toHaveLength(24)
    expect(found.at(-1)).toMatchObject({ sku: 'laatste', brand: 'B' })
  })
  it('zegt welk verzoek Jumbo weigerde', async () => {
    const { last } = page(() => ({ errors: [{ message: 'PersistedQueryNotFound' }] }))
    expect(await last('a', 'search', 'melk')).toMatchObject({ refused: true })
  })
  it('ziet pas dat je bent ingelogd als de site dat ook ziet', async () => {
    const answer = () => ({ data: null })
    expect((await page(answer, 'user-session=x; country=nl').last('a', 'loggedIn'))!.value).toBe(false)
    expect((await page(answer, 'user-session=x; CdId=1; CustomerType=B2C').last('a', 'loggedIn'))!.value).toBe(true)
  })
  it('logt elk verzoek, zonder inhoud van cookies', async () => {
    const { last, messages } = page(() => ({ errors: [{ message: 'stuk' }] }), 'CdId=geheim; CustomerType=B2C')
    await last('a', 'search', 'melk')
    const logs = messages.flatMap((m) => (m.log ? [String(m.log)] : []))
    expect(logs[0]).toBe('pagina /, ingelogd')
    expect(logs[1]).toMatch(/^SearchProducts HTTP 200 \d+ ms fout: stuk$/)
    expect(JSON.stringify(messages)).not.toContain('geheim')
  })
})
