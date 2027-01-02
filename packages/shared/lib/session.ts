import { resetCollections, sendWaiting } from './collection'
import { forgetLog } from './log'
import type { LoginInput } from './loginLink'
import { onActive } from './platform'
import { createStore, useStore } from './store'
import { shared, storageKey, supabase } from './supabase'
import { toast } from './toast'
import { forgetViewing } from './viewing'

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

/** Wie hier het laatst was, met het huishouden. */
function cached(): { userId: string; household: Household } | null {
  try {
    const last = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
    return last?.userId && last.household ? last : null
  } catch {
    return null
  }
}

function remember() {
  const { userId, household } = session.get()
  localStorage.setItem(CACHE, JSON.stringify({ userId, household }))
}

/** Het huishouden komt uit Thuis en niet alleen uit wat we nog wisten. */
let fresh = false

export async function loadHousehold() {
  const { userId } = session.get()
  if (!supabase || !userId) return patch({ failed: false, household: null })
  // Meteen openen met wat we al weten, ook zonder bereik in de winkel
  const last = cached()
  const known = last?.userId === userId ? last.household : null
  patch(known ? { failed: false, household: known, ready: true } : { failed: false, household: null })
  // Zonder geldige login antwoordt Supabase met niets, en dat zou lijken op geen huishouden
  const { data: auth } = await supabase.auth.getSession()
  if (session.get().userId !== userId) return
  if (!auth.session) return patch({ failed: !known })
  const { data, error } = await supabase
    .from('household_members')
    .select('households(id, name, category_order)')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle()
  if (session.get().userId !== userId) return
  if (error) return patch({ failed: !known })
  patch({ failed: false, household: (data?.households ?? null) as unknown as Household | null })
  fresh = true
  remember()
}

/** Van wie de bewaarde login is, ook als die verlopen is. */
async function keptUser(): Promise<string | null> {
  try {
    const kept = await (shared?.storage ?? localStorage).getItem(storageKey)
    return JSON.parse(kept ?? 'null')?.user?.id ?? null
  } catch {
    return null
  }
}

let started: Promise<void> | null = null
/** Kan vaker en ook zonder scherm: een widget die iets wil bewaren wacht hier ook op. */
export const initSession = () => (started ??= begin())

async function begin() {
  if (!supabase) {
    const order = localStorage.getItem(DEMO_ORDER)
    patch({ ready: true, userId: 'demo', household: { id: 'demo', name: 'Thuis', category_order: order ? JSON.parse(order) : null } })
    return
  }
  supabase.auth.onAuthStateChange((event, now) => {
    const userId = now?.user.id ?? null
    // Zonder bereik is een verlopen login niet te vernieuwen. Dat is geen uitloggen: dat zegt Supabase apart.
    if (!userId && event !== 'SIGNED_OUT') return
    const same = userId === session.get().userId
    if (same && (fresh || event === 'INITIAL_SESSION')) return
    if (!same) {
      fresh = false
      patch({ userId, household: null })
    }
    // Niet binnen de callback wachten op Supabase: dat blokkeert de auth-client
    setTimeout(loadHousehold)
  })
  // Was je hier al, dan opent de app meteen; of de login nog klopt blijkt daarna
  const last = cached()
  if (last && (await keptUser()) === last.userId) {
    patch({ userId: last.userId, household: last.household, ready: true })
    void loadHousehold()
  } else {
    const { data } = await supabase.auth.getSession()
    patch({ userId: data.session?.user.id ?? null })
    await loadHousehold()
    patch({ ready: true })
  }
  if (shared) onActive(() => void followLogin())
}

/** Is er intussen in een andere app in- of uitgelogd? */
export async function followLogin() {
  if (!shared) return
  const inside = await shared.check()
  const { userId } = session.get()
  if (!inside && userId) return forget()
  if (!inside || userId) return
  const { data } = await supabase!.auth.getSession()
  patch({ userId: data.session?.user.id ?? null })
  await loadHousehold()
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

const PENDING = 'mini:login-pending'
/** Het adres waar de laatste inlogmail heen ging, zolang daar nog niet mee is ingelogd. */
export const pendingLogin = () => localStorage.getItem(PENDING)
export const forgetLogin = () => localStorage.removeItem(PENDING)

/** `returnTo` opent deze app vanuit de mail, mits dat adres in Supabase is toegestaan. Anders opent Thuis. */
export async function sendLogin(email: string, returnTo: string) {
  // Een account en huishouden maak je in Thuis; hier log je alleen in
  const { error } = await supabase!.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: returnTo } })
  if (error) throw error
  localStorage.setItem(PENDING, email)
}

export async function finishLogin(input: LoginInput) {
  const email = pendingLogin()
  // Alleen als er vanuit deze app om is gevraagd, zodat een vreemde link je niet in een ander account zet
  if (!email || input.kind === 'expired') throw new Error('verlopen')
  const { auth } = supabase!
  const { data, error } =
    input.kind === 'code'
      ? await auth.verifyOtp({ email, token: input.token, type: 'email' })
      : input.kind === 'link'
        ? await auth.verifyOtp({ token_hash: input.tokenHash, type: input.type })
        : await auth.setSession({ access_token: input.accessToken, refresh_token: input.refreshToken })
  if (error) throw error
  forgetLogin()
  patch({ userId: data.user?.id ?? null })
  if (shared) {
    void shared.share()
    toast('Je bent ingelogd in al je apps.')
  }
  await loadHousehold()
}

export async function signOut() {
  if (!supabase) return
  await sendWaiting()
  await forgetViewing()
  forgetLog()
  await supabase.auth.signOut({ scope: 'local' })
  await shared?.leave()
  forget()
}

function forget() {
  resetCollections()
  patch({ userId: null, household: null })
  // De lijst, recepten, kosten en taken horen niet op de telefoon achter te blijven
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
  for (const key of keys) {
    if (key && (/^thuis:(shopping_items|recipes|costs|todos|members|item-prefs|jumbo-mandje):/.test(key) || key === CACHE)) localStorage.removeItem(key)
  }
}
