import { fresh } from '@mini/shared/agent/data'
import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { best, findOne } from '@mini/shared/agent/find'
import { go, home, path } from '@mini/shared/agent/screen'
import { outdated, packsFor, searchFor, total, waiting, type Product } from '@mini/shared/shopping/basket'
import { session } from '@mini/shared/lib/session'
import type { ShoppingItem } from '@mini/shared/shopping/model'
import { adjust, basket, bought, busy, failure, fill, filling, jumbo, loadBasket, needsLogin, tickOrdered } from './jumbo/store'
import { show } from './jumbo/web'

/**
 * Wat je in Boodschappen ziet en met het Jumbo-mandje doet, voor Claude. De lijst zelf aanpassen gaat via de connector
 * van Thuis; de app laat dat vanzelf zien. Bestellen en betalen doet de gebruiker altijd zelf, op de site van Jumbo.
 */
async function list() {
  const col = await fresh<ShoppingItem>('shopping_items')
  loadBasket(session.get().household!.id)
  return col
}
const euro = (cents: number) => Math.round(cents) / 100
const label = (p: Product) => [p.title, p.size].filter(Boolean).join(', ')
const count = (n: number) => `${n} ${n === 1 ? 'boodschap' : 'boodschappen'}`
/** Wat Claude het laatst voorlas, zodat "doe die tweede" precies dat product wordt. */
const offered = new Map<string, Product[]>()

function cart(items: ShoppingItem[]) {
  const now = basket.get()
  const name = (id: string) => items.find((i) => i.id === id)?.name ?? null
  return {
    bezig: !!filling.get(),
    totaal: euro(total(now)),
    in_mandje: Object.entries(now).flatMap(([id, p]) => (p ? [{ boodschap: name(id), product: label(p), aantal: p.count, prijs: p.cents === null ? null : euro(p.cents * p.count) }] : [])),
    niet_gevonden: items.filter((i) => !i.checked && now[i.id] === null).map((i) => i.name),
    nog_niet_erin: waiting(items, now).map((i) => i.name),
  }
}

function calm() {
  if (filling.get() || busy.get()) throw new Refusal('Het mandje wordt nog gevuld. Vraag over een paar tellen jumbo_stand op.')
}

/** Het mandje openen vult het ook. Dat doet Claude alleen als erom is gevraagd, dus anders blijft het scherm staan. */
function showCart(items: ShoppingItem[], pick = '') {
  if (path.get() === '/jumbo' || !(waiting(items, basket.get()).length + outdated(items, basket.get()).length)) go('/jumbo', { kies: pick })
}

const open = defineAction({
  name: 'open',
  description:
    'Laat iets zien in de app Boodschappen: de lijst, de volgorde van de afdelingen of het deelpaneel. Iets op de lijst zetten, afvinken of wijzigen doe je met de gewone boodschappen-tools; voor Jumbo zijn er de jumbo-acties.',
  input: { scherm: { type: 'string', options: ['lijst', 'volgorde', 'delen'], description: 'Wat er open moet' } },
  async run({ scherm }) {
    const items = (await list()).items.get()
    home({ start: scherm })
    return {
      result: { te_halen: items.filter((i) => !i.checked).map((i) => ({ id: i.id, naam: i.name, hoeveel: i.quantity })) },
      said: { lijst: 'opende je lijst', volgorde: 'opende je looproute', delen: 'opende Deel lijst' }[scherm],
      back: scherm === 'lijst' ? undefined : { label: 'Terug', run: () => home({ start: 'lijst' }) },
    }
  },
})

const vul = defineAction({
  name: 'vul_jumbo',
  description:
    'Opent het Jumbo-mandje in de app en zet alles van de boodschappenlijst erin wat er nog niet in ligt. Alleen als de gebruiker daarom vraagt. Dit bestelt niets. Duurt soms langer dan het antwoord; vraag dan jumbo_stand op.',
  input: {},
  async run() {
    const items = (await list()).items.get()
    const todo = waiting(items, basket.get()).length
    const changed = outdated(items, basket.get()).length
    if (!todo && !Object.keys(basket.get()).length) throw new Refusal('Er staat niets op de lijst voor Jumbo.')
    go('/jumbo', { kies: '' })
    failure.set(null)
    await Promise.race([fill(items), new Promise((r) => setTimeout(r, 6000))])
    if (needsLogin.get()) throw new Refusal('De gebruiker moet eerst één keer inloggen bij Jumbo. Dat scherm staat nu open.')
    if (failure.get()) throw new Refusal(`Jumbo reageert niet.${failure.get()!.half ? ' Misschien ligt er al iets in het mandje.' : ''}`)
    const now = cart(items)
    const done = todo - now.nog_niet_erin.length - items.filter((i) => !i.checked && basket.get()[i.id] === null).length
    return { result: now, said: now.bezig ? 'vult je Jumbo-mandje' : done > 0 ? `zette ${count(done)} in je Jumbo-mandje` : changed ? 'werkte je Jumbo-mandje bij' : 'opende je Jumbo-mandje' }
  },
})

const stand = defineAction({
  name: 'jumbo_stand',
  description: 'Wat er volgens de app in het Jumbo-mandje ligt, met prijzen, wat niet gevonden is en of het vullen nog bezig is.',
  input: {},
  readOnly: true,
  run: async () => ({ result: cart((await list()).items.get()) }),
})

const boodschap = { type: 'string', description: 'Naam of id van de boodschap op de lijst' } as const

const zoek = defineAction({
  name: 'jumbo_zoek',
  description: 'Laat zien welke producten Jumbo heeft voor een boodschap, met prijs. Kies er daarna een met jumbo_wijzig.',
  input: { boodschap, zoekwoord: { type: 'string', optional: true, description: 'Alleen als er op iets anders gezocht moet worden dan de naam op de lijst' } },
  async run({ boodschap, zoekwoord }) {
    calm()
    const items = (await list()).items.get()
    const item = findOne(items.filter((i) => !i.checked), boodschap, (i) => i.name, 'De boodschap')
    const found = (await searchFor(jumbo, zoekwoord ? { name: zoekwoord, quantity: null } : item, bought.get())).slice(0, 6)
    if (!found.length) throw new Refusal('Niets gevonden bij Jumbo.')
    offered.set(item.id, found)
    showCart(items, item.id)
    const mine = new Set(bought.get().map((p) => p.sku))
    const now = basket.get()[item.id]
    return { result: { nu: now ? label(now) : null, producten: found.map((p) => ({ product: label(p), prijs: p.cents === null ? null : euro(p.cents), eerder_gekocht: mine.has(p.sku) })) }, said: `zocht ${zoekwoord ?? item.name} bij Jumbo` }
  },
})

const wijzig = defineAction({
  name: 'jumbo_wijzig',
  description: 'Verandert iets in het Jumbo-mandje: een ander product, een ander aantal, of het eruit halen. De boodschap blijft op de lijst staan. De app onthoudt een ander product voor de volgende keer.',
  input: {
    boodschap,
    product: { type: 'string', optional: true, description: 'Het nieuwe product, precies zoals jumbo_zoek het gaf' },
    aantal: { type: 'number', min: 0, max: 20, optional: true, description: 'Aantal verpakkingen; 0 haalt het uit het mandje' },
  },
  async run({ boodschap, product, aantal }) {
    calm()
    const items = (await list()).items.get()
    const item = findOne(items.filter((i) => !i.checked), boodschap, (i) => i.name, 'De boodschap')
    const old = basket.get()[item.id] ?? null
    if (!product && aantal === undefined) throw new Refusal('Wat moet er anders: het product of het aantal?')
    if (old && !old.lineId) throw new Refusal('Dit kan alleen de gebruiker zelf aanpassen, op de site van Jumbo. Open die met jumbo_bestellen.')
    if (!old && !product) throw new Refusal(`${item.name} ligt niet in het mandje.`)
    const out = aantal !== undefined && Math.round(aantal) === 0
    let next: Product | null = old
    if (product && !out) {
      const options = offered.get(item.id) ?? (await searchFor(jumbo, { name: product, quantity: null }, bought.get())).slice(0, 6)
      next = options.find((p) => label(p) === product) ?? best(options, product, label) ?? null
      if (!next) throw new Refusal(`"${product}" is er niet bij. Wel: ${options.map(label).join('; ')}.`)
    }
    showCart(items)
    const amount = aantal === undefined ? (old?.count ?? packsFor(item.quantity, next!)) : Math.max(1, Math.round(aantal))
    if (!(await adjust(item, out ? null : { ...next!, count: amount }, true))) throw new Refusal('Dat lukte niet bij Jumbo.')
    return {
      result: cart(items),
      said: out ? `haalde ${item.name} uit je mandje` : `zette ${amount} × ${next!.title} in je mandje`,
      back: { label: 'Zet terug', run: () => adjust(item, old, true) },
    }
  },
})

const bestellen = defineAction({
  name: 'jumbo_bestellen',
  description: 'Opent het mandje op de site van Jumbo in de app, zodat de gebruiker zelf kan bestellen en betalen. Claude bestelt nooit.',
  input: {},
  async run() {
    calm()
    const items = (await list()).items.get()
    if (!Object.values(basket.get()).some(Boolean)) throw new Refusal('Het Jumbo-mandje is nog leeg. Vul het eerst met vul_jumbo.')
    showCart(items)
    show('bestellen', '/mandje')
    return { result: { geopend: true, let_op: 'De gebruiker bestelt en betaalt zelf.', nog_niet_erin: cart(items).nog_niet_erin }, said: 'opende je mandje bij Jumbo' }
  },
})

const besteld = defineAction({
  name: 'jumbo_besteld',
  description: 'De gebruiker zegt dat de bestelling bij Jumbo is geplaatst: vinkt af wat in het mandje zat en maakt het mandje in de app leeg. Alleen als de gebruiker dat zelf zegt.',
  input: {},
  async run() {
    calm()
    const col = await list()
    if (!Object.values(basket.get()).some(Boolean)) throw new Refusal('Het Jumbo-mandje in de app is leeg.')
    const { count: n, undo } = tickOrdered({ stored: col.items.get, update: col.update })
    home({ start: 'lijst' })
    return { result: { afgevinkt: n }, said: `vinkte ${count(n)} af`, back: { label: 'Zet terug', run: undo } }
  },
})

export const acties: readonly AnyAction[] = [open, vul, stand, zoek, wijzig, bestellen, besteld]
