import { reactive, readonly } from 'vue'
import { resetCollections } from './collection'
import { supabase } from './supabase'

export interface Household {
  id: string
  name: string
  category_order: string[] | null
}

const state = reactive({
  ready: false,
  /** Ingelogd, maar het huishouden kon niet geladen worden (offline of storing). */
  failed: false,
  userId: null as string | null,
  household: null as Household | null,
})

const CACHE = 'mini:household'

function cachedHousehold(userId: string): Household | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
    return cached?.userId === userId ? cached.household : null
  } catch {
    return null
  }
}

async function loadHousehold() {
  state.failed = false
  if (!supabase || !state.userId) {
    state.household = null
    return
  }
  const userId = state.userId
  // Meteen openen met wat we al weten, ook zonder bereik in de winkel
  state.household = cachedHousehold(userId)
  if (state.household) state.ready = true
  const { data, error } = await supabase
    .from('household_members')
    .select('households(id, name, category_order)')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle()
  if (error) {
    state.failed = !state.household
    return
  }
  state.household = (data?.households ?? null) as unknown as Household | null
  remember()
}

function remember() {
  localStorage.setItem(CACHE, JSON.stringify({ userId: state.userId, household: state.household }))
}

let started = false

export async function initSession() {
  if (started) return
  started = true
  if (!supabase) {
    state.userId = 'demo'
    const order = localStorage.getItem('mini:demo-order')
    state.household = { id: 'demo', name: 'Thuis', category_order: order ? JSON.parse(order) : null }
    state.ready = true
    return
  }
  const { data } = await supabase.auth.getSession()
  state.userId = data.session?.user.id ?? null
  await loadHousehold()
  state.ready = true
  supabase.auth.onAuthStateChange((_event, session) => {
    const id = session?.user.id ?? null
    if (id === state.userId) return
    state.userId = id
    // Niet binnen de callback wachten op Supabase: dat blokkeert de auth-client
    setTimeout(loadHousehold)
  })
}

export function useSession() {
  return {
    state: readonly(state),
    householdId: () => state.household?.id ?? '',
    retry: loadHousehold,
    async setCategoryOrder(order: string[]) {
      if (!state.household) return
      const before = state.household
      state.household = { ...before, category_order: order }
      if (!supabase) return localStorage.setItem('mini:demo-order', JSON.stringify(order))
      const { error } = await supabase.from('households').update({ category_order: order }).eq('id', before.id)
      if (error) {
        state.household = before
        throw error
      }
      remember()
    },
    async sendCode(email: string) {
      if (!supabase) return
      // Een account en huishouden maak je in Thuis; hier log je alleen in
      const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
      if (error) throw error
    },
    async verifyCode(email: string, token: string) {
      if (!supabase) return
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
      if (error) throw error
      state.userId = data.user?.id ?? null
      await loadHousehold()
    },
    async signOut() {
      if (!supabase) return
      await supabase.auth.signOut({ scope: 'local' })
      state.userId = null
      state.household = null
      // De lijst en recepten horen niet op de telefoon achter te blijven
      for (const key of Object.keys(localStorage)) {
        if (/^thuis:(shopping_items|recipes|item-prefs):/.test(key) || key === CACHE) localStorage.removeItem(key)
      }
      resetCollections()
    },
  }
}
