import { getCollection } from '@mini/shared/lib/collection'
import { session } from '@mini/shared/lib/session'
import { createStore, type Store } from '@mini/shared/lib/store'
import { isDemo } from '@mini/shared/lib/supabase'
import { readRecipe, readable, samePage, type Draft } from '@mini/shared/recipes/page'
import type { Recipe } from '@mini/shared/recipes/store'
import { isoDate } from '@mini/shared/todos/dates'
import { randomUUID } from 'expo-crypto'
import { examples } from './examples'
import { get } from './net'
import { ELSEWHERE, hostOf, pick, SITES, type Fetch, type SiteId } from './sites'

/** Een recept dat de app voor je vond. Het staat nog niet bij je recepten. */
export interface Find extends Draft {
  id: string
  site: SiteId
  source_url: string
  /** Dag waarop hij erbij kwam: 2027-01-02. */
  day: string
}

const KEEP_DAYS = 30
const PER_SITE = 2
/** Zoveel sites komen per dag aan de beurt. De eerste keer allemaal, anders begint het zo kaal. */
const SITES_A_DAY = 3
/** Na een mislukte poging niet bij elke keer openen opnieuw. */
const PAUSE = 20 * 60_000

function saved<T>(key: string, initial: T): Store<T> {
  let start = initial
  try {
    start = JSON.parse(localStorage.getItem(key) ?? 'null') ?? initial
  } catch {
    /* onleesbaar: opnieuw beginnen */
  }
  const store = createStore<T>(start)
  store.subscribe(() => localStorage.setItem(key, JSON.stringify(store.get())))
  return store
}

export const finds = saved<Find[]>('recepten:ontdek', [])
/** Alles wat ooit langskwam; dat komt niet nog eens. */
const seen = saved<string[]>('recepten:ontdek:gezien', [])
export const off = saved<SiteId[]>('recepten:ontdek:uit', [])
/** Wanneer elke site voor het laatst iets gaf. */
const days = saved<Partial<Record<SiteId, string>>>('recepten:ontdek:dagen', {})
export const busy = createStore(false)
/** Geen enkele site gaf antwoord. */
export const failed = createStore(false)

const recipes = () => getCollection<Recipe>('recipes', session.get().household?.id ?? '')
const mine = () => recipes().items.get()
export const savedAs = (all: readonly Recipe[], url: string) => all.find((r) => r.source_url && samePage(r.source_url) === samePage(url)) ?? null

/** Wat je deze keer bewaarde blijft nog even staan, met een vinkje. */
export const keptNow = createStore<string[]>([])

/** Wat er te zien is: nieuwste dag eerst, zonder wat je al hebt. */
export function visible(all: readonly Find[], own: readonly Recipe[], hidden: readonly SiteId[], kept: readonly string[], site: SiteId | null = null) {
  const have = new Set(own.map((r) => samePage(r.source_url)))
  return all.filter((f) => !hidden.includes(f.site) && (!site || f.site === site) && (kept.includes(f.id) || !have.has(samePage(f.source_url))))
}
export const shownNow = (site: SiteId | null = null) => visible(finds.get(), mine(), off.get(), keptNow.get(), site)

/** Kort en steeds hetzelfde voor dezelfde pagina. */
function idOf(url: string) {
  let a = 5381
  let b = 52711
  for (const c of samePage(url)) {
    a = (Math.imul(a, 33) ^ c.charCodeAt(0)) >>> 0
    b = (Math.imul(b, 31) + c.charCodeAt(0)) >>> 0
  }
  return `v${a.toString(36)}${b.toString(36)}`
}

/** Om en om, zodat niet één site bovenaan staat. */
const weave = <T,>(lists: T[][]) => Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat()

let running: Promise<number> | null = null
let tried = 0
/** Gaf net geen antwoord; een ander gaat dan voor. */
const missed = new Set<SiteId>()

/** Welke sites nu aan de beurt zijn: wie het langst niets gaf eerst. */
function turn(today: string, only?: SiteId) {
  const last = days.get()
  const on = SITES.filter((s) => !off.get().includes(s.id))
  const todo = on.filter((s) => last[s.id] !== today)
  if (only) return todo.filter((s) => s.id === only)
  if (!Object.keys(last).length) return todo
  const order = (s: { id: SiteId }) => `${missed.has(s.id) ? 1 : 0}${last[s.id] ?? ''}`
  return todo.sort((a, b) => order(a).localeCompare(order(b))).slice(0, Math.max(0, SITES_A_DAY - (on.length - todo.length)))
}

/** Vult één keer per dag aan. Met `again` ook als het net mislukte. Geeft hoeveel erbij kwamen. */
export function refill({ again = false, only = undefined as SiteId | undefined, now = Date.now(), fetcher = get, chance = Math.random as () => number } = {}): Promise<number> {
  if (running) return only ? running.then(() => refill({ again: true, only, now, fetcher, chance })) : running
  const today = isoDate(new Date(now))
  const todo = turn(today, only)
  if (isDemo && fetcher === get) {
    if (!finds.get().length) finds.set(examples(today, isoDate(new Date(now - 3 * 86400_000))))
    return Promise.resolve(0)
  }
  if (!todo.length || (!again && now - tried < PAUSE)) return Promise.resolve(0)
  tried = now
  busy.set(true)
  return (running = (async () => {
    const known = new Set([...seen.get(), ...mine().map((r) => samePage(r.source_url))])
    const done = await Promise.allSettled(todo.map((s) => pick(s, PER_SITE, known, fetcher, now, chance)))
    const good = todo.flatMap((s, i) => (done[i]!.status === 'fulfilled' ? [{ site: s.id, ...(done[i] as PromiseFulfilledResult<Awaited<ReturnType<typeof pick>>>).value }] : []))
    todo.forEach((s, i) => (done[i]!.status === 'fulfilled' ? missed.delete(s.id) : missed.add(s.id)))
    failed.set(!good.length)
    if (!good.length) return 0
    const added = weave(good.map(({ site, drafts }) => drafts.map((d): Find => ({ ...d, source_url: d.source_url!, id: idOf(d.source_url!), site, day: today }))))
    const limit = isoDate(new Date(now - KEEP_DAYS * 86400_000))
    // Een leeg antwoord telt ook: dan was er vandaag niets
    days.set({ ...days.get(), ...Object.fromEntries(good.map((g) => [g.site, today])) })
    // Ook pagina's zonder recept, anders kijkt hij daar elke dag opnieuw
    seen.set([...seen.get(), ...good.flatMap((g) => g.looked)].slice(-4000))
    if (added.length) {
      finds.set([...added, ...finds.get().filter((f) => f.day > limit)])
    }
    return added.length
  })().finally(() => {
    running = null
    busy.set(false)
  }))
}

/** Zet een recept bij je eigen recepten. Geeft ook hoe je het ongedaan maakt. */
function add(draft: Draft) {
  const { title, source_url, image_url, servings, time_minutes, tags, ingredients, steps, notes } = draft
  const id = randomUUID()
  void recipes().insert({ id, title, source_url, image_url, servings, time_minutes, tags, ingredients, steps, notes })
  return { id, undo: () => void recipes().remove(id) }
}
export function keep(find: Find) {
  const had = savedAs(mine(), find.source_url)
  if (had) return { id: had.id, had: true, undo: () => {} }
  keptNow.set([...keptNow.get(), find.id])
  const { id, undo } = add(find)
  return {
    id,
    had: false,
    undo: () => {
      undo()
      keptNow.set(keptNow.get().filter((x) => x !== find.id))
    },
  }
}

export const isKept = (find: Find) => !!savedAs(mine(), find.source_url)

/** Haalt hem weer uit je recepten. */
export function unkeep(find: Find) {
  const own = savedAs(mine(), find.source_url)
  if (!own) return () => {}
  void recipes().remove(own.id)
  return () => void recipes().insert({ ...own })
}

/** Deze wil je niet meer zien. */
export function drop(find: Find) {
  const at = finds.get().findIndex((f) => f.id === find.id)
  finds.set(finds.get().filter((f) => f.id !== find.id))
  return () => {
    const now = finds.get()
    if (!now.some((f) => f.id === find.id)) finds.set([...now.slice(0, at), find, ...now.slice(at)])
  }
}

export function toggleSite(id: SiteId) {
  const was = off.get()
  off.set(was.includes(id) ? was.filter((s) => s !== id) : [...was, id])
  if (was.includes(id)) void refill({ again: true, only: id })
}

/** ".../recept/linzensoep-met-citroen/" wordt "Linzensoep met citroen". Zonder leesbaar stuk de naam van de site. */
function titleOf(url: string) {
  const last = url.replace(/[?#].*$/, '').replace(/^https?:\/\/[^/]*/i, '').split('/').filter(Boolean).at(-1) ?? ''
  const words = last.replace(/\.\w+$/, '').split(/[-_]+/).filter((w) => /^[a-z]+$/i.test(w))
  return words.length > 1 ? words.join(' ').replace(/^./, (c) => c.toUpperCase()) : hostOf(url)
}

/** Wat een browser doorgeeft bij Deel: meestal alleen de link, soms met de titel ervoor. */
export function readShare(text: string, subject = '') {
  const url = /https?:\/\/[^\s<>"]+/i.exec(text)?.[0]?.replace(/[).,]+$/, '')
  if (!url) return null
  const said = readable(subject) || readable(text.replace(url, '')).replace(/[\s:–-]+$/, '')
  // "Linzensoep - Allerhande | Albert Heijn" wordt "Linzensoep"
  const title = said.split(/\s[|–—]\s|\s-\s(?=[^-]*$)/)[0]!.trim()
  return { url, title: title || titleOf(url) }
}

/** Wat nu bewaard wordt. Twee keer delen is één keer bewaren. */
const keeping = new Map<string, ReturnType<typeof keepPage>>()

/** Bewaart wat je vanuit een site deelt. Het hele recept als de site dat toelaat, anders de titel met de link. */
export async function keepShared(text: string, subject = '', fetcher: Fetch = get) {
  const share = readShare(text, subject)
  if (!share) return null
  const page = samePage(share.url)
  const busyWith = keeping.get(page)
  // `again`: de eerste keer opent het recept al
  if (busyWith) return { ...(await busyWith), again: true }
  const one = keepPage(share, fetcher).finally(() => keeping.delete(page))
  keeping.set(page, one)
  return { ...(await one), again: false }
}

async function keepPage(share: { url: string; title: string }, fetcher: Fetch) {
  const had = savedAs(mine(), share.url)
  if (had) return { id: had.id, title: had.title, had: true, whole: had.ingredients.length > 0, undo: () => {} }
  const closed = ELSEWHERE.some((s) => s.host.test(hostOf(share.url)))
  // Uit Ontdek kennen we hem al helemaal
  const found = finds.get().find((f) => samePage(f.source_url) === samePage(share.url))
  const load = () => fetcher(share.url).then((html) => readRecipe(html, share.url))
  // Vlak na het openen is er soms nog geen internet, vandaar de tweede poging
  const read = found ?? (closed ? null : await load().catch(load).catch(() => null))
  const draft = read ?? { title: share.title, source_url: share.url, image_url: null, servings: 4, time_minutes: null, tags: [], ingredients: [], steps: [], notes: null }
  return { ...add(draft), title: draft.title, had: false, whole: !!read }
}
