import type { Product } from './basket'
import { categoryFromJumbo, normalize, type CategoryId } from './categories'

/**
 * Kiest bij een boodschap het product dat je bedoelt. De volgorde van Jumbo zelf is daar niet goed in:
 * bij "frambozen" staat een fruitmix bovenaan en bij "kip" een rollade.
 */
export interface Wish {
  name: string
  quantity: string | null
  category: string | null
}

/** Korte namen waarmee je in de winkel iets preciezers bedoelt. */
const MEANS: Record<string, string> = {
  kip: 'kipfilet',
  zalm: 'zalmfilet',
  boter: 'roomboter',
  gehakt: 'rundergehakt',
  eieren: 'scharreleieren',
  parmezaan: 'parmigiano reggiano',
  'spa rood': 'spa intense',
  'spa blauw': 'spa reine',
  'wc-papier': 'toiletpapier',
  'wc papier': 'toiletpapier',
  keukenrol: 'keukenpapier',
}
export const searchTerms = (name: string) => MEANS[normalize(name)] ?? name

/** Zegt de boodschap niet welke soort, dan gaat deze voor. */
const USUAL: Record<string, string[]> = {
  melk: ['halfvolle', 'verse'],
  ui: ['gele'],
  brood: ['volkoren', 'heel'],
  kaas: ['belegen', 'plakken'],
  suiker: ['kristalsuiker'],
  yoghurt: ['halfvolle'],
  olijfoli: ['vierge'],
  zout: ['jozo'],
}

/** Maakt er iets anders van, tenzij de boodschap het zelf noemt. */
const OTHER =
  /^(gesneden|gesnipperde?|gehakte|gekruide?|gemarineerde?|gerookte?|\w+gerookte?|\w*rollade|carpaccio|sashimi|gravad|\w*mix|melange|gemengde?|\w*salade|rauwkost\w*|\w*snack\w*|\w*smaak|shot|smoothie|\w*sap|\w*spread|\w*dip|\w*topping|\w*pesto|\w*saus|gemalen|vriesdroog|gedroogde?|opbak\w*|\w*gratin|knijpfruit|schuim|gourmet|mini|plakjes|schijfjes|julienne|geschrapte|roosjes|gevulde?|klontjes|\w+klontjes|sticks|\w*spray|zoetzuur|\w*ringen|decaf|glutenvrij|lactosevrij|baby|krokant|cocktail|bavarois|ovenschotel|versp\w+|diertjes|light|houdbare|zero|alcoholvrije?|vegetarische?|plantaardige?|poeder|fijngesneden|\w*blokjes|essential)$/
/** Zegt niets over wat het is. */
const PLAIN = /^(jumbo|jumbos|s|nederlandse?|hollandse|verse?|naturel|voordeel\w*|van|de|het|en|goede|aarde|ca|per|stuks?|extra|groot|xxl|pak|fles|zak|voordeelpak|ongezouten|heel|personen)$/

/** Grove woordstam, zodat "frambozen" en "framboos" gelijk zijn. */
export function stem(word: string) {
  let w = word
  if (/eieren$/.test(w)) return w.replace(/eieren$/, 'ei')
  if (/.{3}jes?$/.test(w)) w = w.replace(/jes?$/, '').replace(/(e[lnr])t$/, '$1')
  else if (/..en$/.test(w) && !/[oe]en$/.test(w)) w = w.slice(0, -2)
  else if (/..[bcdfgklmnprt]s$/.test(w)) w = w.slice(0, -1)
  else if (/...e$/.test(w)) w = w.slice(0, -1)
  return w
    .replace(/(aa|oo|ee|uu)(?=[^aeiou])/g, (v) => v[0])
    .replace(/([^aeiou])\1$/, '$1')
    .replace(/z$/, 's')
    .replace(/v$/, 'f')
}
const wordsOf = (s: string) => normalize(s).replace(/['’]/g, '').split(/[^a-z0-9%&]+/).filter(Boolean)

/** Hoe goed een woord uit de titel past. Het laatste deel telt: rundergehakt is gehakt, maar citroensap is geen citroen. */
function fit(asked: string, token: string) {
  if (asked === token) return 1
  if (asked.length >= 2 && token.length >= asked.length + 3 && token.endsWith(asked)) return asked.length > 2 ? 0.85 : 0.6
  if (asked.length >= 3 && token.startsWith(asked)) return 0.25
  return 0
}

const AMOUNT = /(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(kg|kilo|gram|gr|g|liter|ltr|l|ml|cl)\b/i
const UNIT: Record<string, [number, 'g' | 'ml']> = { kg: [1000, 'g'], kilo: [1000, 'g'], gram: [1, 'g'], gr: [1, 'g'], g: [1, 'g'], liter: [1000, 'ml'], ltr: [1000, 'ml'], l: [1000, 'ml'], ml: [1, 'ml'], cl: [10, 'ml'] }

/** "6 x 1,5 L" is 9000 ml. */
export function amountOf(text: string | null | undefined): { n: number; unit: 'g' | 'ml' } | null {
  const m = text?.match(AMOUNT)
  if (!m) return null
  const [by, unit] = UNIT[m[3].toLowerCase()]
  const n = Number(m[1] ?? 1) * Number(m[2].replace(',', '.')) * by
  return n > 0 ? { n, unit } : null
}
const MULTI = /\b\d+\s*x\s*\d|\b\d+-pack\b/i

/** Hoeveel pakken er nodig zijn voor een gewicht of inhoud; een tiende tekort is goed genoeg. Null als het niet te vergelijken is. */
export function packsForAmount(quantity: string | null, product: Pick<Product, 'title' | 'size'>): number | null {
  const want = amountOf(quantity)
  const pack = amountOf(product.title) ?? amountOf(product.size)
  return want && pack && want.unit === pack.unit ? Math.max(1, Math.ceil(want.n / pack.n - 0.1)) : null
}

function matchOf(name: string, tokens: string[]) {
  const asked = wordsOf(name).map(stem)
  if (!asked.length) return { quality: 0, used: new Set<number>() }
  const used = new Set<number>()
  // "vlekken spray" en "vlekkenspray" zijn hetzelfde, net als "cherrytomaat" en "cherry tomaat"
  const whole = stem(wordsOf(name).join(''))
  for (let i = 0; i < tokens.length; i++) {
    if (stem(tokens[i]) === whole) return { quality: 1, used: new Set([i]) }
    if (i && stem(tokens[i - 1] + tokens[i]) === whole) return { quality: 1, used: new Set([i - 1, i]) }
  }
  let sum = 0
  for (const a of asked) {
    let best = 0
    let at = -1
    tokens.forEach((t, i) => {
      const f = fit(a, stem(t))
      if (f > best) [best, at] = [f, i]
    })
    sum += best
    if (at >= 0) used.add(at)
  }
  return { quality: sum / asked.length, used }
}

function score(wish: Wish, p: Product, place: number, bought: number) {
  const tokens = wordsOf(p.title.replace(new RegExp(AMOUNT, 'gi'), ' ').replace(/\d+[.,]?\d*\s*(stuks|st|personen|plus|\+)\b/gi, ' '))
  const meant = searchTerms(wish.name)
  let { quality, used } = matchOf(wish.name, tokens)
  const other = meant === wish.name ? null : matchOf(meant, tokens)
  if (other && other.quality > quality) ({ quality, used } = other)

  // Jumbo kent synoniemen ("keukenpapier", "houmous"); staat zoiets bovenaan, dan telt dat ook
  const near = place < 3 || (bought >= 0 && place < 8) ? 0.7 : 0
  quality = Math.max(quality, near)
  let s = quality * 10 - Math.min(place, 20) * 0.2
  if (/^jumbo/i.test(p.title.trim())) s += 1
  const asked = new Set([...wordsOf(wish.name), ...wordsOf(meant)].flatMap((w) => [w, stem(w)]))
  const brand = new Set(wordsOf(p.brand ?? ''))
  const withAt = tokens.findIndex((t) => t === 'met' || t === '&')
  if (withAt >= 0) s -= used.size && Math.min(...used) > withAt ? 4 : 1.5
  let extra = 0
  tokens.forEach((t, i) => {
    if (used.has(i) || asked.has(t) || brand.has(t) || PLAIN.test(t) || /^[\d%&]+$/.test(t)) return
    if (OTHER.test(t)) s -= 3
    else if (/^biologische?$/.test(t)) s -= 1
    else extra += 0.6
  })
  s -= Math.min(extra, 3)
  const usual = USUAL[stem(normalize(wish.name))]
  if (usual) s += usual.filter((u) => tokens.some((t) => t.includes(u))).length * 1.5

  const department = categoryFromJumbo(p.category)
  const clash = !!department && !!wish.category && wish.category !== 'overig' && !same(department, wish.category as CategoryId)
  if (clash) s -= 4

  const packs = packsForAmount(wish.quantity, p)
  if (packs) {
    const want = amountOf(wish.quantity)!.n
    const gets = (amountOf(p.title) ?? amountOf(p.size))!.n * packs
    s -= Math.min(Math.abs(Math.log2(gets / want)) * 2 + (packs - 1) * 2, 4)
  } else {
    if (amountOf(wish.quantity)) s -= 1.5
    if (MULTI.test(`${p.title} ${p.size ?? ''}`)) s -= 2
    else if ((amountOf(p.title)?.n ?? 0) > 3000) s -= 1.5
  }

  // Wat je vaker koopt is bijna altijd wat je bedoelt, als het tenminste om hetzelfde ding gaat
  if (bought >= 0 && quality >= 0.5) s += clash ? 1 : 7 - Math.min(bought, 200) * 0.01
  return s
}

/** Jumbo deelt broodbeleg en voorraad anders in dan je lijst. */
const NEAR: CategoryId[][] = [
  ['brood', 'kaas-beleg', 'voorraad'],
  ['voorraad', 'snacks', 'dranken'],
  ['drogisterij', 'huishouden'],
]
const same = (a: CategoryId, b: CategoryId) => a === b || NEAR.some((g) => g.includes(a) && g.includes(b))

/** Beste eerst. `bought` is wat je eerder bij Jumbo kocht, het vaakst gekochte eerst. */
export function rank(wish: Wish, found: Product[], bought: Product[] = []): Product[] {
  const history = new Map(bought.map((p, i) => [p.sku, i]))
  const seen = new Set(found.map((p) => p.sku))
  const meant = searchTerms(wish.name)
  // Ook wat Jumbo nu niet toont, zolang de naam echt klopt
  const mine = bought.filter((p) => !seen.has(p.sku) && [wish.name, meant].some((n) => matchOf(n, wordsOf(p.title)).quality >= 0.8))
  return [...found.map((p, i) => ({ p, i })), ...mine.map((p) => ({ p, i: 4 }))]
    .map(({ p, i }) => ({ p, s: score(wish, p, i, history.get(p.sku) ?? -1) }))
    .sort((a, b) => b.s - a.s)
    .map(({ p }) => p)
}
