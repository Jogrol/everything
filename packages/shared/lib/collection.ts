import { randomUUID } from 'expo-crypto'
import { apply, follows, idsOf, revert, reuse, type Op } from './outbox'
import { isOffline, onActive } from './platform'
import { createStore, type Store } from './store'
import { supabase } from './supabase'
import { currentToast, toast } from './toast'
import type { Row } from './types'

/**
 * Gedeelde lijst voor één tabel binnen het huishouden.
 *
 * - Toont direct wat het toestel nog weet, daarna verse gegevens.
 * - Wijzigingen zijn meteen zichtbaar. Zonder bereik blijven ze staan en gaan ze later mee; weigert Thuis ze, dan gaan ze terug.
 * - Loopt live mee, en laadt opnieuw als de app weer voor komt of de verbinding terug is.
 */
export interface Collection<T extends Row> {
  items: Store<T[]>
  loading: Store<boolean>
  /** Laden lukte niet en er is ook niets van een vorige keer. De lijst is dan niet leeg, we weten het gewoon niet. */
  missing: Store<boolean>
  /** Wanneer de gegevens voor het laatst echt zijn opgehaald; 0 als dat nog niet lukte. */
  fetched: Store<number>
  /** Hoeveel wijzigingen op bereik wachten. */
  waiting: Store<number>
  /** Meldt wat er buiten deze app om veranderde, ook terwijl die dicht was. */
  onRemote: (listener: (before: T[], after: T[]) => void) => () => void
  refresh: () => Promise<void>
  insert: (values: Omit<Partial<T>, 'household_id'>) => Promise<T>
  update: (id: string, patch: Partial<T>) => Promise<void>
  remove: (ids: string | string[]) => Promise<void>
}

/** Zo lang na een mislukte poging proberen we het weer, telkens twee keer zo lang. */
const RETRY = 15_000

/** Een half werkende verbinding laat een verzoek anders minutenlang hangen. */
const LIMIT = 15_000
async function limited<A>(ask: (signal: AbortSignal) => PromiseLike<A>): Promise<A> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), LIMIT)
  try {
    return await ask(stop.signal)
  } finally {
    clearTimeout(timer)
  }
}
/** Ligt het aan de verbinding, de server of een verlopen login, en niet aan wat we vroegen? */
const later = (error: unknown, status: number) => isOffline(error) || [0, 401, 408, 429, 502, 503, 504].includes(status)

const registry = new Map<string, { collection: Collection<Row>; dispose: () => void }>()

export function getCollection<T extends Row>(table: string, householdId: string): Collection<T> {
  const key = `${table}:${householdId}`
  const existing = registry.get(key)
  if (existing) return existing.collection as unknown as Collection<T>

  const cacheKey = `thuis:${key}`
  const items = createStore<T[]>([])
  const loading = createStore(true)
  const missing = createStore(false)
  const fetched = createStore(0)
  const listeners = new Set<(before: T[], after: T[]) => void>()
  // Pas als er iets is om mee te vergelijken; de eerste keer laden is geen wijziging
  let known = false
  let disposed = false

  try {
    const cached = localStorage.getItem(cacheKey)
    if (cached) {
      items.set(JSON.parse(cached))
      loading.set(false)
      known = true
    }
  } catch {
    /* onleesbare kopie: gewoon opnieuw laden */
  }

  /** Wat nog naar Thuis moet, op volgorde. Ook dat overleeft het afsluiten van de app. */
  const queueKey = `${cacheKey}:wacht`
  let queue: Op<T>[] = []
  try {
    queue = JSON.parse(localStorage.getItem(queueKey) ?? '[]')
  } catch {
    /* onleesbaar: dan telt wat in Thuis staat */
  }
  const waiting = createStore(0)
  /** Geen bereik: wat hierna komt sluit achteraan, tot de rij weer leeg is. */
  let stuck = queue.length > 0
  if (stuck) waiting.set(queue.length)
  let told = stuck

  // Een lijst die nog nooit geladen is, bewaren we niet: bij de volgende start zou alles wat er al stond nieuw lijken
  if (!known && queue.length) items.set(queue.reduce<T[]>(apply, []))
  const persist = () => {
    if (!disposed && (known || !supabase)) localStorage.setItem(cacheKey, JSON.stringify(items.get()))
  }
  const keepQueue = (next: Op<T>[]) => {
    queue = next
    if (stuck) waiting.set(queue.length)
    if (disposed) return
    if (queue.length) localStorage.setItem(queueKey, JSON.stringify(queue))
    else localStorage.removeItem(queueKey)
  }

  /** Telt wat er in Thuis aankwam, want een momentopname van daarvoor klopt niet meer. */
  let landed = 0
  const running = new Map<Op<T>, Promise<void>>()

  /** Zonder geldige login zegt Supabase niets en doet het niets; dan is het beter om te wachten. */
  const signedIn = () =>
    Promise.race([
      supabase!.auth.getSession().then(
        ({ data }) => !!data.session,
        () => false,
      ),
      new Promise<boolean>((done) => setTimeout(() => done(false), LIMIT)),
    ])

  function request(op: Op<T>, signal: AbortSignal): PromiseLike<{ error: { code: string; message: string } | null; status: number }> {
    const rows = supabase!.from(table)
    if (op.kind === 'insert') return rows.insert(op.row).abortSignal(signal)
    if (op.kind === 'update') return rows.update(op.patch as Record<string, unknown>).eq('id', op.id).abortSignal(signal)
    return rows.delete().in('id', idsOf(op)).abortSignal(signal)
  }

  /** Geeft `false` als het later nog eens moet. */
  async function deliver(op: Op<T>): Promise<boolean> {
    if (!(await signedIn())) return false
    const { error, status } = await limited((signal) => request(op, signal))
    // Was hij al aangekomen en alleen het antwoord niet, dan is het goed
    const arrived = !error || (op.kind === 'insert' && error.code === '23505' && /pkey/.test(error.message))
    if (!arrived && later(error, status)) return false
    landed++
    keepQueue(queue.filter((o) => o !== op))
    if (!arrived && !disposed) {
      items.set((now) => queue.reduce<T[]>(apply, revert(now, op)))
      persist()
      toast('Opslaan mislukt.')
    }
    return true
  }

  let retry: ReturnType<typeof setTimeout> | undefined
  let pause = RETRY
  function wait() {
    stuck = true
    waiting.set(queue.length)
    // Een melding met een weg terug gaat voor; dan zeggen we het bij de volgende wijziging
    if (!told && !disposed && !currentToast.get()?.action) {
      told = true
      toast('Geen bereik. Dit wordt later verstuurd.')
    }
    clearTimeout(retry)
    if (disposed) return
    retry = setTimeout(refresh, pause)
    pause = Math.min(pause * 2, RETRY * 8)
  }

  let flushing: Promise<boolean> | null = null
  /** Verstuurt wat is blijven liggen, een voor een. Geeft `false` als er nog geen bereik is. */
  const flush = () =>
    (flushing ??= (async () => {
      await Promise.all(running.values())
      while (queue.length && !disposed) {
        if (!(await deliver(queue[0]!))) {
          wait()
          return false
        }
      }
      stuck = told = false
      waiting.set(0)
      pause = RETRY
      clearTimeout(retry)
      return true
    })().finally(() => (flushing = null)))

  async function save(op: Op<T>) {
    items.set((now) => apply(now, op))
    persist()
    if (!supabase) return
    const before = [...running].filter(([o]) => follows(op, o)).map(([, done]) => done)
    keepQueue([...queue, op])
    if (stuck) return void (await flush())
    const done = (async () => {
      await Promise.all(before)
      if (stuck || !(await deliver(op))) wait()
    })().finally(() => running.delete(op))
    running.set(op, done)
    await done
  }

  function giveUp() {
    if (disposed) return
    if (!known) {
      missing.set(true)
      clearTimeout(retry)
      retry = setTimeout(refresh, pause)
      pause = Math.min(pause * 2, RETRY * 8)
    }
    loading.set(false)
  }

  async function load(): Promise<void> {
    if (!supabase || disposed) return loading.set(false)
    if (stuck && !(await flush())) return giveUp()
    if (!(await signedIn())) return giveUp()
    const seen = landed
    const { data, error, status } = await limited((signal) =>
      supabase!.from(table).select('*').eq('household_id', householdId).order('created_at', { ascending: true }).abortSignal(signal),
    )
    if (disposed) return
    if (error) {
      if (!later(error, status)) toast('Kon niet laden. Probeer het zo opnieuw.')
      return giveUp()
    }
    if (landed !== seen) return load()
    const before = items.get()
    // Wat nog onderweg is blijft in beeld
    const after = reuse(before, queue.reduce<T[]>(apply, (data ?? []) as T[]))
    items.set(after)
    missing.set(false)
    loading.set(false)
    if (!stuck) pause = RETRY
    const first = !known
    known = true
    if (first || after !== before) persist()
    fetched.set(Date.now())
    if (!first && after !== before) for (const listener of [...listeners]) listener(before, after)
  }

  let busy: Promise<void> | null = null
  let next: Promise<void> | null = null
  /** Vraagt iemand erom terwijl er al iets loopt, dan volgt er precies één ronde met de nieuwste stand. */
  function refresh(): Promise<void> {
    if (!busy) return (busy = load().finally(() => (busy = null)))
    return (next ??= busy.catch(() => {}).then(() => {
      next = null
      return refresh()
    }))
  }

  const collection: Collection<T> = {
    items,
    loading,
    missing,
    fetched,
    waiting,
    onRemote(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    refresh,
    async insert(values) {
      const row = { id: randomUUID(), created_at: new Date().toISOString(), ...values, household_id: householdId } as unknown as T
      await save({ kind: 'insert', row })
      return row
    },
    async update(id, patch) {
      const before = items.get().find((r) => r.id === id)
      if (!before) return
      const old = Object.fromEntries(Object.keys(patch).map((k) => [k, before[k as keyof T]])) as Partial<T>
      await save({ kind: 'update', id, patch, old })
    },
    async remove(ids) {
      const list = Array.isArray(ids) ? ids : [ids]
      const rows = items.get().filter((r) => list.includes(r.id))
      if (rows.length) await save({ kind: 'remove', rows })
    },
  }

  const cleanup: (() => void)[] = []
  if (supabase) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 150)
    }
    supabase
      .channel(key)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` }, soon)
      // Ook na het herstellen van de verbinding, want wat er intussen veranderde is niet doorgegeven
      .subscribe((status) => status === 'SUBSCRIBED' && soon())
    cleanup.push(onActive(refresh), () => {
      clearTimeout(timer)
      clearTimeout(retry)
    })
    refresh()
  } else loading.set(false)

  registry.set(key, {
    collection: collection as unknown as Collection<Row>,
    dispose() {
      disposed = true
      for (const stop of cleanup) stop()
    },
  })
  return collection
}

/** Hoeveel wijzigingen in deze app nog niet in Thuis staan. */
export const countWaiting = () => [...registry.values()].reduce((sum, { collection }) => sum + collection.waiting.get(), 0)

/** Probeert nog één keer te versturen wat is blijven liggen, maar houdt niemand lang op. */
export async function sendWaiting() {
  if (!countWaiting()) return
  await Promise.race([Promise.allSettled([...registry.values()].map(({ collection }) => collection.refresh())), new Promise((done) => setTimeout(done, 6000))])
}

/** Bij uitloggen alle gedeelde lijsten vergeten. */
export function resetCollections() {
  for (const { dispose } of registry.values()) dispose()
  registry.clear()
  supabase?.removeAllChannels()
}
