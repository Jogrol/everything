import { resetCollections } from './collection'
import { createStore, useStore } from './store'
import { supabase } from './supabase'

export interface Household {
  id: string
  name: string
  category_order: string[] | null
}

interface Session {
  ready: boolean
  /** Ingelogd, maar het huishouden kon niet geladen worden (offline of storing). */
  failed: boolean
  userId: string | null
  household: Household | null
}

export const session = createStore<Session>({ ready: false, failed: false, userId: null, household: null })
export const useSession = () => useStore(session)
const patch = (values: Partial<Session>) => session.set((now) => ({ ...now, ...values }))

const CACHE = 'mini:household'
const DEMO_ORDER = 'mini:demo-order'

function cachedHousehold(userId: string): Household | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
    return cached?.userId === userId ? cached.household : null
  } catch {
    return null
  }
}

function remember() {
  const { userId, household } = session.get()
  localStorage.setItem(CACHE, JSON.stringify({ userId, household }))
}

export async function loadHousehold() {
  const { userId } = session.get()
  if (!supabase || !userId) return patch({ failed: false, household: null })
  // Meteen openen met wat we al weten, ook zonder bereik in de winkel
  const known = cachedHousehold(userId)
  patch(known ? { failed: false, household: known, ready: true } : { failed: false, household: null })
  const { data, error } = await supabase
    .from('household_members')
    .select('households(id, name, category_order)')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle()
  if (session.get().userId !== userId) return
  if (error) return patch({ failed: !known })
  patch({ household: (data?.households ?? null) as unknown as Household | null })
  remember()
}

let started = false

export async function initSession() {
  if (started) return
  started = true
  if (!supabase) {
    const order = localStorage.getItem(DEMO_ORDER)
    patch({ ready: true, userId: 'demo', household: { id: 'demo', name: 'Thuis', category_order: order ? JSON.parse(order) : null } })
    return
  }
  const { data } = await supabase.auth.getSession()
  patch({ userId: data.session?.user.id ?? null })
  await loadHousehold()
  patch({ ready: true })
  supabase.auth.onAuthStateChange((_event, now) => {
    const userId = now?.user.id ?? null
    if (userId === session.get().userId) return
    patch({ userId, household: null })
    // Niet binnen de callback wachten op Supabase: dat blokkeert de auth-client
    setTimeout(loadHousehold)
  })
}

export async function setCategoryOrder(order: string[]) {
  const before = session.get().household
  if (!before) return
  patch({ household: { ...before, category_order: order } })
  if (!supabase) return localStorage.setItem(DEMO_ORDER, JSON.stringify(order))
  const { error } = await supabase.from('households').update({ category_order: order }).eq('id', before.id)
  if (error) {
    patch({ household: before })
    throw error
  }
  remember()
}

export async function sendCode(email: string) {
  // Een account en huishouden maak je in Thuis; hier log je alleen in
  const { error } = await supabase!.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
  if (error) throw error
}

export async function verifyCode(email: string, token: string) {
  const { data, error } = await supabase!.auth.verifyOtp({ email, token, type: 'email' })
  if (error) throw error
  patch({ userId: data.user?.id ?? null })
  await loadHousehold()
}

export async function signOut() {
  if (!supabase) return
  await supabase.auth.signOut({ scope: 'local' })
  resetCollections()
  patch({ userId: null, household: null })
  // De lijst en recepten horen niet op de telefoon achter te blijven
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
  for (const key of keys) {
    if (key && (/^thuis:(shopping_items|recipes|item-prefs):/.test(key) || key === CACHE)) localStorage.removeItem(key)
  }
}
