import { ref, type Ref } from 'vue'
import { supabase } from './supabase'
import { toast } from './toast'
import type { Row } from './types'

/**
 * Gedeelde, reactieve lijst voor één tabel binnen het huishouden.
 *
 * - Toont direct de laatst bekende data (localStorage-cache), daarna verse data.
 * - Wijzigingen zijn optimistisch: de UI past zich meteen aan.
 * - Live sync via Supabase Realtime + opnieuw laden als de app weer zichtbaar wordt
 *   (iOS sluit websockets op de achtergrond).
 * - Zonder Supabase (demo-modus) wordt alles in localStorage bewaard.
 *
 * Elke module-tabel heeft minimaal: id (uuid), household_id, created_at.
 */
export type { Row }

export interface Collection<T extends Row> {
  items: Ref<T[]>
  loading: Ref<boolean>
  refresh: () => Promise<void>
  insert: (values: Omit<Partial<T>, 'id' | 'household_id' | 'created_at'>) => Promise<T>
  update: (id: string, patch: Partial<T>) => Promise<void>
  remove: (ids: string | string[]) => Promise<void>
}

const registry = new Map<string, Collection<Row>>()

function uuid() {
  return crypto.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

export function useCollection<T extends Row>(table: string, householdId: string): Collection<T> {
  const key = `${table}:${householdId}`
  const existing = registry.get(key)
  if (existing) return existing as unknown as Collection<T>

  const cacheKey = `thuis:${key}`
  const items = ref<T[]>([]) as Ref<T[]>
  const loading = ref(true)

  try {
    const cached = localStorage.getItem(cacheKey)
    if (cached) {
      items.value = JSON.parse(cached)
      loading.value = false
    }
  } catch {
    /* lege cache */
  }

  const persist = () => {
    try {
      localStorage.setItem(cacheKey, JSON.stringify(items.value))
    } catch {
      /* opslag vol of geblokkeerd */
    }
  }

  async function refresh() {
    if (!supabase) {
      loading.value = false
      return
    }
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: true })
    loading.value = false
    if (error) {
      if (navigator.onLine) toast('Kon niet laden. Probeer het zo opnieuw.')
      return
    }
    items.value = (data ?? []) as T[]
    persist()
  }

  async function run(op: () => PromiseLike<{ error: unknown }>, rollback: T[]) {
    if (!supabase) return persist()
    persist()
    const { error } = await op()
    if (error) {
      items.value = rollback
      persist()
      toast(navigator.onLine ? 'Opslaan mislukt.' : 'Je bent offline, dit is niet opgeslagen.')
    }
  }

  const collection: Collection<T> = {
    items,
    loading,
    refresh,
    async insert(values) {
      const row = {
        ...values,
        id: uuid(),
        household_id: householdId,
        created_at: new Date().toISOString(),
      } as unknown as T
      const before = items.value
      items.value = [...items.value, row]
      await run(() => supabase!.from(table).insert(row), before)
      return row
    },
    async update(id, patch) {
      const before = items.value
      items.value = items.value.map((r) => (r.id === id ? { ...r, ...patch } : r))
      await run(() => supabase!.from(table).update(patch as Record<string, unknown>).eq('id', id), before)
    },
    async remove(ids) {
      const list = Array.isArray(ids) ? ids : [ids]
      if (!list.length) return
      const before = items.value
      items.value = items.value.filter((r) => !list.includes(r.id))
      await run(() => supabase!.from(table).delete().in('id', list), before)
    },
  }

  if (supabase) {
    let timer: number | undefined
    const debounced = () => {
      clearTimeout(timer)
      timer = window.setTimeout(refresh, 150)
    }
    supabase
      .channel(key)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` },
        debounced,
      )
      .subscribe()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') refresh()
    })
    window.addEventListener('online', refresh)
    refresh()
  } else {
    // Demo: synchroniseer tussen tabbladen
    window.addEventListener('storage', (e) => {
      if (e.key === cacheKey && e.newValue) items.value = JSON.parse(e.newValue)
    })
    loading.value = false
  }

  registry.set(key, collection as unknown as Collection<Row>)
  return collection
}

/** Bij uitloggen alle gedeelde lijsten vergeten. */
export function resetCollections() {
  registry.clear()
  supabase?.removeAllChannels()
}
