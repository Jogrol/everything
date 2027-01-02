import { beforeEach, describe, expect, it, vi } from 'vitest'

const disk = vi.hoisted(() => {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) })
  return m
})
const own = vi.hoisted((): { rows: any[] } => ({ rows: [] }))
const browser = vi.hoisted(() => ({ openBrowserAsync: vi.fn(async () => {}) }))
const state = vi.hoisted(() => ({ change: (_: string) => {} }))
const router = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn(), canGoBack: () => true, setParams: vi.fn(), dismissTo: vi.fn() }))
vi.mock('react-native', () => ({ AppState: { addEventListener: (_: string, f: (s: string) => void) => ((state.change = f), { remove() {} }) } }))
vi.mock('expo-web-browser', () => browser)
vi.mock('expo-router', () => ({ router, usePathname: () => '/' }))
vi.mock('expo-crypto', () => ({ randomUUID: () => `id-${own.rows.length + 1}` }))
vi.mock('../packages/shared/lib/supabase', () => ({ isDemo: false, supabase: null }))
vi.mock('../packages/shared/lib/session', () => ({ initSession: async () => {}, session: { get: () => ({ household: { id: 'h' } }) } }))
vi.mock('../packages/shared/lib/collection', () => ({
  getCollection: () => ({
    refresh: async () => {},
    items: { get: () => own.rows },
    insert: async (r: object) => void (own.rows = [...own.rows, { created_at: '2027', ...r }]),
    remove: async (id: string) => void (own.rows = own.rows.filter((r) => r.id !== id)),
  }),
}))

const NOW = Date.parse('2027-01-02T10:00:00Z')
const DAY = 86400_000
const recipe = (url: string) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: `Recept ${url.split('/').filter(Boolean).at(-1)}`, image: 'https://foto.test/a.jpg', recipeIngredient: ['1 ui'], recipeInstructions: 'Bak.' })}</script>`
const sitemap = (base: string) => Array.from({ length: 30 }, (_, i) => `<url><loc>${base}r${i}</loc><lastmod>${new Date(NOW - (i < 3 ? i : 100 + i) * DAY).toISOString()}</lastmod></url>`).join('')
const feed = [0, 1, 2, 3].map((i) => `<item><title>x</title><link>https://www.lekkerensimpel.com/${i === 1 ? 'nieuws' : `l${i}`}/</link><pubDate>${new Date(NOW - i * DAY).toUTCString()}</pubDate></item>`).join('')
const net = (down: string[] = []) =>
  vi.fn(async (url: string) => {
    if (down.some((d) => url.includes(d))) throw new Error('weg')
    if (url.includes('sitemap_metaobject')) return sitemap('https://ottolenghi.co.uk/pages/recipes/')
    if (url.includes('leu_recipe')) return sitemap('https://www.leukerecepten.nl/recepten/')
    if (url.includes('24kitchen.nl/sitemap')) return sitemap('https://www.24kitchen.nl/recepten/')
    if (url.includes('sitemap-recepten')) return sitemap('https://rutgerbakt.nl/taart/')
    if (url.includes('chickslovefood.com/recipe-sitemap')) return sitemap('https://chickslovefood.com/recept/')
    if (url.includes('/feed/')) return url.includes('paged') ? '' : feed.replaceAll('www.lekkerensimpel.com', url.split('/')[2]!)
    return url.includes('nieuws') ? '<html></html>' : recipe(url)
  })

async function start() {
  vi.resetModules()
  const store = await import('../apps/recepten/src/discover/store')
  return { ...store, toast: await import('../packages/shared/lib/toast'), visit: await import('../apps/recepten/src/discover/visit'), define: await import('../packages/shared/agent/define'), acties: (await import('../apps/recepten/src/acties')).acties }
}
beforeEach(() => {
  disk.clear()
  own.rows = []
  vi.clearAllMocks()
})

describe('Ontdek vult aan', () => {
  it('haalt één keer per dag, om en om, en slaat over wat geen recept is', async () => {
    const s = await start()
    const fetcher = net()
    expect(await s.refill({ now: NOW, fetcher, chance: () => 0 })).toBe(14)
    expect(s.shownNow().slice(0, 3).map((f) => f.site)).toEqual(['ottolenghi', 'lekker', 'leuke'])
    expect(s.shownNow().some((f) => f.title.includes('nieuws'))).toBe(false)
    fetcher.mockClear()
    expect(await s.refill({ now: NOW + 3600_000, fetcher })).toBe(0)
    expect(fetcher).not.toHaveBeenCalled()
    // Ook na een nieuwe start; en morgen komen er andere bij
    const t = await start()
    expect(t.shownNow()).toHaveLength(14)
    await t.refill({ now: NOW + DAY, fetcher: net(), chance: () => 0 })
    const urls = t.shownNow().map((f) => f.source_url)
    expect(urls.length).toBe(19)
    expect(new Set(urls).size).toBe(19)
  })
  it('laat drie sites per dag om de beurt aan het woord, en een site die je net aanzet meteen', async () => {
    const s = await start()
    s.off.set(['leuke'])
    await s.refill({ now: NOW, fetcher: net(), chance: () => 0 })
    const on = async (day: number, down: string[] = []) => {
      await s.refill({ now: NOW + day * DAY, fetcher: net(down), chance: () => 0 })
      return [...new Set(s.finds.get().filter((f) => f.day === new Date(NOW + day * DAY).toISOString().slice(0, 10)).map((f) => f.site))]
    }
    expect(await on(1)).toEqual(['ottolenghi', 'lekker', '24kitchen'])
    expect(await on(2)).toEqual(['rutger', 'chicks', 'francesca'])
    s.off.set([])
    expect(await s.refill({ now: NOW + 2 * DAY, again: true, only: 'leuke', fetcher: net(), chance: () => 0 })).toBe(2)
    // Wie geen antwoord gaf, houdt de anderen de dag erna niet tegen
    expect(await on(3, ['ottolenghi'])).not.toContain('ottolenghi')
    expect(await on(4)).toHaveLength(3)
  })
  it('ruimt na dertig dagen op en haalt niets dubbel', async () => {
    const s = await start()
    await s.refill({ now: NOW, fetcher: net(), chance: () => 0 })
    const first = s.shownNow().map((f) => f.source_url)
    await s.refill({ now: NOW + 31 * DAY, fetcher: net(), chance: () => 0 })
    expect(s.shownNow().every((f) => !first.includes(f.source_url))).toBe(true)
  })
  it('laat één kapotte site de rest niet tegenhouden en probeert die de dag erna weer', async () => {
    const s = await start()
    await s.refill({ now: NOW, fetcher: net(['ottolenghi']), chance: () => 0 })
    expect(new Set(s.shownNow().map((f) => f.site))).toEqual(new Set(['lekker', 'leuke', '24kitchen', 'rutger', 'chicks', 'francesca']))
    expect(s.failed.get()).toBe(false)
    expect(await s.refill({ now: NOW + 60_000, fetcher: net() })).toBe(0)
    expect(await s.refill({ now: NOW + DAY, fetcher: net(), chance: () => 0 })).toBe(5)
  })
  it('slaat één kapotte pagina over, en haalt een site op die je tijdens het ophalen aanzet', async () => {
    const s = await start()
    s.off.set(['leuke'])
    const round = s.refill({ now: NOW, fetcher: net(['recipes/r0']), chance: () => 0 })
    s.off.set([])
    await s.refill({ now: NOW, only: 'leuke', fetcher: net(), chance: () => 0 })
    await round
    const count = (site: string) => s.shownNow().filter((f) => f.site === site).length
    expect([count('ottolenghi'), count('leuke')]).toEqual([2, 2])
  })
  it('zegt het als niets lukt', async () => {
    const s = await start()
    await s.refill({ now: NOW, fetcher: net(['http']) })
    expect(s.failed.get()).toBe(true)
  })
})

describe('bewaren', () => {
  it('zet het hele recept erbij, toont het nog even en kan terug', async () => {
    const s = await start()
    await s.refill({ now: NOW, fetcher: net(), chance: () => 0 })
    const [f] = s.shownNow()
    const { undo } = s.keep(f!)
    expect(own.rows).toMatchObject([{ title: f!.title, source_url: f!.source_url, ingredients: [{ name: 'ui', amount: 1 }], steps: ['Bak.'] }])
    expect(own.rows[0]).not.toHaveProperty('site')
    expect(s.shownNow()).toContain(f)
    expect(s.keep(f!).had).toBe(true)
    // Na een nieuwe start is hij weg uit Ontdek
    expect((await start()).shownNow().some((x) => x.id === f!.id)).toBe(false)
    undo()
    expect(own.rows).toEqual([])
  })
  it('vraagt het als je terugkomt van de site, maar niet als je hem al hebt', async () => {
    const s = await start()
    await s.refill({ now: NOW, fetcher: net(), chance: () => 0 })
    const [f] = s.shownNow()
    await s.visit.visit(f!)
    expect(browser.openBrowserAsync).toHaveBeenCalledWith(f!.source_url, expect.anything())
    state.change('active')
    expect(s.toast.currentToast.get()).toBeNull()
    state.change('background')
    state.change('active')
    expect(s.toast.currentToast.get()?.text).toBe(`Bevalt ${f!.title}?`)
    s.toast.currentToast.get()!.action!.run()
    expect(own.rows).toHaveLength(1)
  })
  it('bewaart gedeelde links, en haalt niets op bij sites die dat niet willen', async () => {
    const s = await start()
    const fetcher = net()
    expect(await s.keepShared('Kijk: https://www.ah.nl/allerhande/recept/R-1/linzensoep', 'Linzensoep - Allerhande | Albert Heijn', fetcher)).toMatchObject({ title: 'Linzensoep', whole: false })
    expect(fetcher).not.toHaveBeenCalled()
    expect(await s.keepShared('https://site.test/taart', '', fetcher)).toMatchObject({ title: 'Recept taart', whole: true })
    expect(await s.keepShared('https://www.site.test/taart/?utm_source=x', '', fetcher)).toMatchObject({ had: true })
    // Eén keer geen antwoord mag; daarna bewaart hij de link, met een leesbare naam
    let n = 0
    expect(await s.keepShared('https://site.test/koek', '', (url) => (n++ ? net()(url) : Promise.reject(new Error('weg'))))).toMatchObject({ title: 'Recept koek', whole: true })
    expect(await s.keepShared('https://site.test/recept/soep-van-prei/?fbclid=1', '', net(['http']))).toMatchObject({ title: 'Soep van prei', whole: false })
    // Andere pagina, ook al verschilt alleen de vraag; en twee keer tikken is één keer bewaren
    const both = await Promise.all([s.keepShared('https://site.test/?p=1', '', fetcher), s.keepShared('https://site.test/?p=1', '', fetcher), s.keepShared('https://site.test/?p=2', '', fetcher)])
    expect(new Set(both.map((b) => b!.id)).size).toBe(2)
    expect(await s.keepShared('geen link', '', fetcher)).toBeNull()
    expect(own.rows).toHaveLength(6)
    await s.refill({ now: NOW, fetcher: net(), chance: () => 0 })
    fetcher.mockClear()
    expect(await s.keepShared(s.shownNow()[0]!.source_url, '', fetcher)).toMatchObject({ whole: true })
    expect(fetcher).not.toHaveBeenCalled()
  })
})

describe('Claude bedient Ontdek', () => {
  it('toont, opent, bewaart, haalt weg en zet terug', async () => {
    const s = await start()
    await s.refill({ now: Date.now(), fetcher: net(), chance: () => 0 })
    const run = (name: string, input: object = {}) => s.define.runAction(s.acties, name, input, { late: false })
    const shown = (await run('ontdek', { site: 'leuke' })).result as { aantal: number; recepten: { titel: string; id: string }[] }
    expect(shown.aantal).toBe(2)
    expect(router.push).toHaveBeenCalledWith({ pathname: '/ontdek', params: { site: 'leuke' } })
    const { id } = shown.recepten[0]!
    await run('ontdek_open', { recept: id })
    expect(browser.openBrowserAsync).toHaveBeenCalled()
    await run('ontdek_bewaar', { recept: id })
    expect(own.rows).toHaveLength(1)
    const out = await run('ontdek_bewaar', { recept: id, eruit: true })
    expect(own.rows).toHaveLength(0)
    await out.back!.run()
    expect(own.rows).toHaveLength(1)
    const before = s.shownNow().length
    const gone = await run('ontdek_weg', { recept: s.shownNow()[1]!.id })
    expect(s.shownNow()).toHaveLength(before - 1)
    await gone.back!.run()
    expect(s.shownNow()).toHaveLength(before)
    await run('ontdek_sites', { site: 'lekker', aan: false })
    expect(s.shownNow().some((f) => f.site === 'lekker')).toBe(false)
  })
})
