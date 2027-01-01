import type { Collection } from '@mini/shared/lib/collection'
import { record } from '@mini/shared/lib/log'
import { createStore, useStore } from '@mini/shared/lib/store'
import { isDemo } from '@mini/shared/lib/supabase'
import { toast } from '@mini/shared/lib/toast'
import { change, match, outdated, packsFor, place, Refused, waiting, type Basket, type Placed, type Product } from '@mini/shared/shopping/basket'
import type { ShoppingItem } from '@mini/shared/shopping/model'
import { useEffect } from 'react'
import { loadChosen, saveChosen } from './choices'
import { demoJumbo } from './demo'
import { jumbo as site, show, webMode } from './web'

export const jumbo = isDemo ? demoJumbo : site

/** `auto`: de app zag zelf dat je bent ingelogd. `zelf`: je zei het met "Klaar", dus dan controleren we niet. */
const LOGIN = 'mini:jumbo-login'
export const loggedInBefore = () => isDemo || !!localStorage.getItem(LOGIN)

/** Wat er volgens deze telefoon bij Jumbo in het mandje ligt. */
export const basket = createStore<Basket>({})
export interface Filling {
  /** Alles wat deze keer naar Jumbo gaat. */
  ids: string[]
  found: Basket
}
export const filling = createStore<Filling | null>(null)
/** `half`: het ging mis tijdens het toevoegen, dus misschien ligt er al iets in. */
export const failure = createStore<{ half: boolean; detail: string } | null>(null)
/** Wat je eerder bij Jumbo kocht, het vaakst gekochte eerst. Blijft alleen in het geheugen. */
export const bought = createStore<Product[]>([])
export const needsLogin = createStore(false)
export const busy = createStore(false)

let household = ''
const key = () => `thuis:jumbo-mandje:${household}`

function keep(next: Basket) {
  basket.set(next)
  localStorage.setItem(key(), JSON.stringify(next))
}

export function loadBasket(householdId: string) {
  if (household === householdId) return
  household = householdId
  try {
    basket.set(JSON.parse(localStorage.getItem(key()) ?? '{}'))
  } catch {
    basket.set({})
  }
}
export function useBasket(householdId: string) {
  useEffect(() => loadBasket(householdId), [householdId])
  return useStore(basket)
}

export function forgetBasket() {
  household = ''
  basket.set({})
  failure.set(null)
  bought.set([])
  localStorage.removeItem(LOGIN)
  webMode.set('uit')
}

/** Lukt dit niet, dan kiest de app zonder; het mandje gaat voor. */
async function loadBought() {
  if (bought.get().length) return
  try {
    bought.set(await jumbo.bought())
    record('jumbo', `eerder gekocht: ${bought.get().length} producten`)
  } catch (e) {
    record('jumbo', `eerder gekocht lukt niet: ${(e as Error)?.message ?? e}`)
  }
}

/** Zet alles wat nog niet bij Jumbo ligt in het mandje. Loopt door, ook als je intussen teruggaat naar de lijst. */
export async function fill(items: ShoppingItem[]) {
  const todo = waiting(items, basket.get())
  const other = outdated(items, basket.get())
  if (filling.get() || busy.get() || !(todo.length + other.length)) return
  if (!loggedInBefore()) return needsLogin.set(true)
  failure.set(null)
  record('jumbo', `vult mandje: ${todo.length} nieuw, ${other.length} gewijzigd`)
  filling.set({ ids: todo.map((i) => i.id), found: {} })
  let found: Basket = {}
  let adding = false
  try {
    if (!isDemo) {
      // Zei je zelf dat je was ingelogd, dan gaat het ook door als de controle niets oplevert
      const sure = localStorage.getItem(LOGIN) === 'auto'
      const yes = sure ? await jumbo.loggedIn() : await jumbo.loggedIn().catch(() => false)
      record('jumbo', `ingelogd: ${yes ? 'ja' : 'nee'} (${localStorage.getItem(LOGIN)})`)
      if (yes) localStorage.setItem(LOGIN, 'auto')
      else if (sure) {
        localStorage.removeItem(LOGIN)
        return needsLogin.set(true)
      }
    }
    const [chosen] = await Promise.all([loadChosen(household), loadBought()])
    const onFound = (id: string, placed: Placed | null) => filling.set((now) => now && { ...now, found: { ...now.found, [id]: placed } })
    found = await match(jumbo, todo, chosen, onFound, bought.get())
    for (const i of todo) {
      const sku = found[i.id]?.sku
      const why = bought.get().some((p) => p.sku === sku) ? ' (eerder gekocht)' : ''
      record('jumbo', `kiest bij ${i.name}: ${found[i.id]?.title ?? 'niets'}${why}`)
    }
    record('jumbo', `gevonden: ${Object.values(found).filter(Boolean).length} van ${todo.length}`)
    adding = true
    if (todo.length) keep(await place(jumbo, basket.get(), found))
    for (const item of other) {
      const p = basket.get()[item.id]
      if (!p) continue
      const count = packsFor(item.quantity, p)
      if (count === p.count) keep({ ...basket.get(), [item.id]: { ...p, asked: item.quantity } })
      else keep(await change(jumbo, basket.get(), item.id, { ...p, count, asked: item.quantity }, keep))
    }
    record('jumbo', `klaar: ${Object.values(basket.get()).filter((p) => p?.lineId).length} in het mandje`)
  } catch (e) {
    record('jumbo', `vullen mislukt${adding ? ' tijdens toevoegen' : ''}: ${(e as Error)?.message ?? e}`)
    if (adding && e instanceof Refused && todo.some((i) => found[i.id] && !basket.get()[i.id])) viaSite(found)
    else failure.set({ half: adding, detail: (e as Error)?.message ?? String(e) })
  } finally {
    filling.set(null)
  }
}

/** Jumbo neemt ook producten aan via een adres, zoals receptensites dat doen. Werkt dus ook als het rechtstreekse verzoek wordt geweigerd. */
function viaSite(found: Basket) {
  const lines = Object.values(found).flatMap((p) => (p ? [{ sku: p.sku, quantity: p.count }] : []))
  keep({ ...basket.get(), ...found })
  show('bestellen', `/mandje?add=${encodeURIComponent(JSON.stringify(lines))}`)
}

export function startLogin() {
  show('inloggen', '/inloggen')
}
export function loginDone(how: 'auto' | 'zelf') {
  record('jumbo', `inloggen klaar (${how})`)
  localStorage.setItem(LOGIN, how)
  needsLogin.set(false)
  webMode.set('achtergrond')
}

/** Ander product of aantal, of eruit (`next` is null). `quiet`: zonder melding, want die van Claude staat er al. */
export async function adjust(item: { id: string; name: string; quantity: string | null }, next: (Product & { count: number }) | null, quiet = false) {
  const before = basket.get()
  const old = before[item.id]
  if (busy.get() || filling.get()) return false
  busy.set(true)
  const swapped = !!next && next.sku !== old?.sku
  const placed: Placed | null = next && { ...next, asked: item.quantity, lineId: null }
  // Meteen laten zien; gaat het mis, dan komt de stand van Jumbo terug
  basket.set({ ...before, [item.id]: placed && { ...placed, lineId: old?.lineId ?? null } })
  let left = before
  try {
    keep(await change(jumbo, before, item.id, placed, (now) => (left = now)))
    if (!next) keep({ ...basket.get(), [item.id]: null })
  } catch (e) {
    record('jumbo', `aanpassen mislukt: ${(e as Error)?.message ?? e}`)
    keep(left)
    if (!quiet) toast('Dat lukte niet bij Jumbo. Probeer het opnieuw.')
    busy.set(false)
    return false
  }
  busy.set(false)
  if (swapped && next) {
    saveChosen(household, item.name, next).then(
      () => quiet || toast('Onthouden voor de volgende keer'),
      () => quiet || toast('Gewisseld, maar niet onthouden.'),
    )
  }
  return true
}

/** Er is besteld: vink af wat in het mandje zat, en begin met een leeg mandje. */
export function tickOrdered({ stored, update }: { stored: () => ShoppingItem[]; update: Collection<ShoppingItem>['update'] }) {
  const before = basket.get()
  const items = stored().filter((i) => !i.checked && before[i.id])
  const mark = (checked: boolean) => items.forEach((i) => void update(i.id, { checked, checked_at: checked ? new Date().toISOString() : null }))
  mark(true)
  keep({})
  return {
    count: items.length,
    undo: () => {
      mark(false)
      keep(before)
    },
  }
}
