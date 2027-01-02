import type { Ingredient, Recipe } from './model'

/** Alles van een recept behalve waar het bewaard wordt. */
export type Draft = Pick<Recipe, 'title' | 'source_url' | 'image_url' | 'servings' | 'time_minutes' | 'tags' | 'ingredients' | 'steps' | 'notes'>

const NAMED: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', rsquo: '’', lsquo: '‘', eacute: 'é', egrave: 'è', euml: 'ë', iuml: 'ï', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', hellip: '…' }
const decode = (s: string) =>
  s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex: string, nr: string, name: string) => {
    if (name) return NAMED[name.toLowerCase()] ?? all
    const code = hex ? parseInt(hex, 16) : Number(nr)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })

/** Gewone tekst: sommige sites coderen hun tekens twee keer. */
export const readable = (s: unknown) =>
  typeof s === 'string'
    ? decode(decode(s))
        .replace(/<[^>]*>/g, ' ')
        .replace(/[\s\u200b]+/g, ' ')
        .trim()
    : ''

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v])
type Json = Record<string, unknown>
const isJson = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)

/** Het recept zoals sites het voor zoekmachines klaarzetten (schema.org), waar het ook in de pagina zit. */
function findRecipe(v: unknown, depth = 0): Json | null {
  if (depth > 6) return null
  if (isJson(v) && list(v['@type']).includes('Recipe')) return v
  for (const x of Array.isArray(v) ? v : isJson(v) ? Object.values(v) : []) {
    const found = x && typeof x === 'object' ? findRecipe(x, depth + 1) : null
    if (found) return found
  }
  return null
}

function embedded(html: string) {
  for (const [, body] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      // Losse regeleinden in een tekst mogen niet in JSON, maar sites doen het wel
      const found = findRecipe(JSON.parse(body!.replace(/[\u0000-\u001f]+/g, ' ')))
      if (found) return found
    } catch {
      /* een ander blok kan wel goed zijn */
    }
  }
  return null
}

/** PT1H20M wordt 80. */
export function minutes(v: unknown) {
  const m = typeof v === 'string' ? /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/.exec(v) : null
  return m ? Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) || null : null
}

function image(v: unknown, base: string): string | null {
  const first = list(v)[0]
  const src = typeof first === 'string' ? first : isJson(first) ? first.url : null
  if (typeof src !== 'string' || !src) return null
  const url = decode(src).replace(/^\/\//, 'https://').replace(/^\/(?=[^/])/, `${base}/`)
  if (!/^https?:\/\//.test(url)) return null
  // Shopify bewaart ook foto's die Android niet toont; als jpg kan altijd
  return /\/cdn\/shop\//.test(url) ? `${url.replace(/([?&])width=\d+/, '$1width=1000')}${url.includes('?') ? '&' : '?'}format=jpg` : url
}

/** Koppen per onderdeel vallen weg; de stappen eronder blijven op volgorde. */
function steps(v: unknown): string[] {
  const all = list(v).flatMap((x): string[] => {
    if (isJson(x)) return x.itemListElement ? steps(x.itemListElement) : [readable(x.text ?? x.name)]
    return typeof x === 'string' ? x.split(/<\/(?:p|li)>|<br\s*\/?>|\n+/i).map(readable) : []
  })
  // Een zin die over twee stappen is verdeeld hoort bij elkaar
  const out: string[] = []
  for (const s of all.filter(Boolean)) {
    if (out.length && /[\p{L}\p{N},]$/u.test(out.at(-1)!) && /^\p{Ll}/u.test(s)) out[out.length - 1] += ` ${s}`
    else out.push(s)
  }
  // Blokhaken betekenen in de app: dit is een ingrediënt
  return out.map((s) => s.replace(/\[/g, '(').replace(/\]/g, ')'))
}

const PARTS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }
const NUMBER = String.raw`\d+\s+\d+\s*[/⁄]\s*\d+|\d+\s*[/⁄]\s*\d+|\d+(?:[.,]\d+)?\s*[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛]`
const AMOUNT = new RegExp(String.raw`^(${NUMBER})(?:\s*(?:-|–|à|tot)\s*(${NUMBER}))?(?!\p{L}{0,2}\d)\s*`, 'u')

function number(s: string) {
  const mixed = /^(?:(\d+)\s+)?(\d+)\s*[/⁄]\s*(\d+)$/.exec(s.trim())
  if (mixed) return Number(mixed[3]) ? Number(mixed[1] ?? 0) + Number(mixed[2]) / Number(mixed[3]) : 0
  const part = PARTS[s.trim().at(-1)!] ?? 0
  return Number(s.replace(/[½¼¾⅓⅔⅛\s]/g, '').replace(',', '.') || 0) + part
}

const UNITS: [RegExp, string][] = [
  [/^(?:gram|gr|g)\b\.?/i, 'g'],
  [/^(?:kilogram|kilo|kg)\b\.?/i, 'kg'],
  [/^(?:milliliter|ml)\b\.?/i, 'ml'],
  [/^(?:deciliter|dl)\b\.?/i, 'dl'],
  [/^(?:liters?|litres?|l)\b\.?/i, 'l'],
  [/^(?:eetlepels?|el|tablespoons?|tbsps?)\b\.?/i, 'el'],
  [/^(?:theelepels?|tl|teaspoons?|tsps?)\b\.?/i, 'tl'],
  [/^(?:teentjes?|tenen|teen)\b/i, 'teen'],
  [/^(?:blikjes?|blikken|blik|tins?|cans?)\b/i, 'blik'],
  [/^(?:zakjes?|zakken|zak)\b/i, 'zak'],
  [/^(?:pakjes?|pakken|pak|packs?)\b/i, 'pak'],
  [/^(?:potjes?|potten|pot|jars?)\b/i, 'pot'],
  [/^(?:bosjes?|bossen|bos|bunch(?:es)?)\b/i, 'bos'],
  [/^(?:takjes?|takken|tak|sprigs?)\b/i, 'takje'],
  [/^(?:rollen|rol)\b/i, 'rol'],
  [/^(?:plakjes?|plakken|plak|slices?)\b/i, 'plak'],
  [/^(?:stukjes?|stuks?)\b/i, 'stuk'],
  [/^(?:snufjes?|snuf|pinch(?:es)?)\b/i, 'snufje'],
  [/^(?:scheutjes?|scheut)\b/i, 'scheutje'],
  [/^(?:handjes?|handfuls?|handful)\b/i, 'handje'],
]
/** Deze kunnen ook zonder getal vooraan staan: "snufje zout". */
const LOOSE = new Set(['snufje', 'scheutje', 'handje'])
const PANTRY = /(?:^|\s)(?:zout|zeezout|olijfolie|zonnebloemolie|olie|bloem|suiker|salt|olive oil|sunflower oil|plain flour|caster sugar)(?:$|\s)|^(?:zwarte |black )?pep(?:er|per)$/i

/** "300 gr kipgehakt (mager)" wordt 300 g, kipgehakt, mager. Van "2-3" tellen we het meeste, want dit gaat ook naar de boodschappen. */
export function readIngredient(line: string): Ingredient | null {
  let rest = readable(line)
  const notes: string[] = []
  rest = rest.replace(/^eventueel\s+/i, () => (notes.push('eventueel'), ''))
  let amount: number | null = null
  const found = AMOUNT.exec(rest)
  if (found) {
    amount = number(found[2] ?? found[1]!) || null
    if (amount) amount = Math.round(amount * 1000) / 1000
    rest = rest.slice(found[0].length)
  }
  let unit: string | null = null
  for (const [word, name] of UNITS) {
    const m = (amount || LOOSE.has(name)) && word.exec(rest)
    if (!m) continue
    unit = name
    rest = rest.slice(m[0].length).replace(/^\s*(?:of\s+|van\s+|met\s+)?/i, '')
    break
  }
  rest = rest.replace(/\s*\(([^()]*)\)/g, (_, inside: string) => (inside.trim() && notes.push(inside.trim()), ''))
  // Een komma tussen twee cijfers is geen pauze
  const cut = rest.search(/[,:;](?!\d)/)
  if (cut > 0) {
    notes.push(rest.slice(cut + 1).trim())
    rest = rest.slice(0, cut)
  }
  const name = rest.replace(/^[\s,.:;–-]+|[\s,.:;–-]+$/g, '')
  if (!name) return null
  return { name, amount, unit, note: notes.filter(Boolean).join(', ') || null, pantry: PANTRY.test(name) && !/ op olie$|crisp/i.test(name) }
}

/** Van specifiek naar algemeen; de eerste twee die passen worden de soorten van het recept. */
const TAGS: [RegExp, string][] = [
  [/vegetari|vegan/, 'vega'],
  [/soep|soup/, 'soep'],
  [/pasta|spaghetti|lasagne/, 'pasta'],
  [/salad/, 'salade'],
  [/nagerecht|dessert|toetje/, 'toetje'],
  [/bakrecept|baking|cake|koek|taart/, 'bakken'],
  [/borrel|canap|hapje/, 'borrel'],
  [/bijgerecht|side/, 'bijgerecht'],
  [/saus|sauzen|dip|dressing/, 'saus'],
  [/ontbijt|brunch|breakfast/, 'ontbijt'],
  [/hoofdgerecht|main/, 'hoofdgerecht'],
]

const host = (url: string) => /^https?:\/\/[^/?#]+/.exec(url)?.[0] ?? ''

/** Leest een recept uit een pagina, of `null` als de site het er niet in zet. */
export function readRecipe(html: string, url: string): Draft | null {
  const r = embedded(html)
  const title = readable(r?.name).replace(/\s[-–|]\s*recept$/i, '')
  if (!r || !title) return null
  const ingredients = list(r.recipeIngredient).flatMap((i) => (typeof i === 'string' ? (readIngredient(i) ?? []) : []))
  if (!ingredients.length) return null
  const cover = /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i.exec(html)?.[1]
  const servings = Number(/\d+/.exec(String(list(r.recipeYield)[0] ?? ''))?.[0])
  const kinds = [...list(r.recipeCategory), ...list(r.keywords), title].map(readable).join(' ').toLowerCase()
  return {
    title,
    source_url: url,
    image_url: image(r.image, host(url)) ?? image(cover, host(url)),
    servings: servings > 0 && servings <= 50 ? servings : 4,
    time_minutes: minutes(r.totalTime) ?? ((minutes(r.prepTime) ?? 0) + (minutes(r.cookTime) ?? 0) || null),
    tags: TAGS.filter(([word]) => word.test(kinds)).map(([, tag]) => tag).slice(0, 2),
    ingredients,
    steps: steps(r.recipeInstructions),
    // De app rekent met een aantal, dus zeg het als dat een aanname is
    notes: servings > 0 && servings <= 50 ? null : 'De site zegt niet voor hoeveel personen dit is.',
  }
}

/** Wat sites en apps achter een link plakken om je te volgen. */
const TRACKING = /^(utm_.*|mc_.*|fbclid|gclid|igsh|igshid|si|srsltid|ref)(=|$)/i

/** Zelfde pagina, ook met een volgstaartje of www ervoor. De rest van de vraag telt mee: daar zit soms het recept in (?p=12). */
export function samePage(url: string | null) {
  const [page = '', query = ''] = (url ?? '').replace(/#.*$/, '').split(/\?(.*)/s)
  const rest = query.split('&').filter((q) => q && !TRACKING.test(q)).sort().join('&')
  return page.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '') + (rest && `?${rest}`)
}
