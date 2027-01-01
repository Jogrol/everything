import { randomUUID } from 'expo-crypto'
import { isOffline, onActive } from './platform'
import { createStore, type Store } from './store'
import { supabase } from './supabase'
import { toast } from './toast'
import type { Row } from './types'

/**
 * Gedeelde lijst voor één tabel binnen het huishouden.
 *
 * - Toont direct wat het toestel nog weet, daarna verse gegevens.
 * - Wijzigingen zijn meteen zichtbaar en worden teruggedraaid als opslaan mislukt.
 * - Loopt live mee, en laadt opnieuw als de app weer voor komt of de verbinding terug is.
 */
export interface Collection<T extends Row> {
  items: Store<T[]>
  loading: Store<boolean>
  /** Wanneer de gegevens voor het laatst echt zijn opgehaald; 0 als dat nog niet lukte. */
  fetched: Store<number>
  /** Meldt wat er buiten deze app om veranderde, ook terwijl die dicht was. */
  onRemote: (listener: (before: T[], after: T[]) => void) => () => void
  refresh: () => Promise<void>
  insert: (values: Omit<Partial<T>, 'household_id'>) => Promise<T>
  update: (id: string, patch: Partial<T>) => Promise<void>
  remove: (ids: string | string[]) => Promise<void>
}

const registry = new Map<string, { collection: Collection<Row>; dispose: () => void }>()

export function getCollection<T extends Row>(table: string, householdId: string): Collection<T> {
  const key = `${table}:${householdId}`
  const existing = registry.get(key)
  if (existing) return existing.collection as unknown as Collection<T>

  const cacheKey = `thuis:${key}`
  const items = createStore<T[]>([])
  const loading = createStore(true)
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

  const persist = () => {
    if (!disposed) localStorage.setItem(cacheKey, JSON.stringify(items.get()))
  }

  // Een momentopname van vóór een wijziging mag die wijziging niet overschrijven
  let pending = 0
  let writes = 0
  let stale = false

  async function refresh(): Promise<void> {
    if (!supabase || disposed) return loading.set(false)
    const seen = writes
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: true })
    if (disposed) return
    loading.set(false)
    if (error) {
      if (!isOffline(error)) toast('Kon niet laden. Probeer het zo opnieuw.')
      return
    }
    if (pending) {
      stale = true
      return
    }
    if (writes !== seen) return refresh()
    const before = items.get()
    const after = (data ?? []) as T[]
    items.set(after)
    persist()
    fetched.set(Date.now())
    if (known) for (const listener of [...listeners]) listener(before, after)
    known = true
  }

  async function save(op: () => PromiseLike<{ error: unknown }>, undo: (now: T[]) => T[]) {
    persist()
    if (!supabase) return
    pending++
    writes++
    const { error } = await op()
    pending--
    if (error && !disposed) {
      // Alleen deze wijziging terug, niet wat er intussen bij kwam
      items.set(undo)
      persist()
      toast(isOffline(error) ? 'Je bent offline, dit is niet opgeslagen.' : 'Opslaan mislukt.')
    }
    if (stale && !pending) {
      stale = false
      refresh()
    }
  }

  const collection: Collection<T> = {
    items,
    loading,
    fetched,
    onRemote(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    refresh,
    async insert(values) {
      const row = { id: randomUUID(), created_at: new Date().toISOString(), ...values, household_id: householdId } as unknown as T
      items.set((now) => [...now, row])
      await save(
        () => supabase!.from(table).insert(row),
        (now) => now.filter((r) => r.id !== row.id),
      )
      return row
    },
    async update(id, patch) {
      const before = items.get().find((r) => r.id === id)
      if (!before) return
      const old = Object.fromEntries(Object.keys(patch).map((k) => [k, before[k as keyof T]])) as Partial<T>
      items.set((now) => now.map((r) => (r.id === id ? { ...r, ...patch } : r)))
      await save(
        () => supabase!.from(table).update(patch as Record<string, unknown>).eq('id', id),
        (now) => now.map((r) => (r.id === id ? { ...r, ...old } : r)),
      )
    },
    async remove(ids) {
      const list = Array.isArray(ids) ? ids : [ids]
      const gone = items.get().filter((r) => list.includes(r.id))
      if (!gone.length) return
      items.set((now) => now.filter((r) => !list.includes(r.id)))
      await save(
        () => supabase!.from(table).delete().in('id', list),
        (now) => [...now, ...gone].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      )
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
    cleanup.push(onActive(refresh), () => clearTimeout(timer))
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

/** Bij uitloggen alle gedeelde lijsten vergeten. */
export function resetCollections() {
  for (const { dispose } of registry.values()) dispose()
  registry.clear()
  supabase?.removeAllChannels()
}
