import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect } from 'react'
import { AppState } from 'react-native'
import type { apps } from './apps'
import { createStore, useStore } from './store'
import { supabase } from './supabase'

/**
 * Houdt in Thuis bij wat je open hebt, zodat Claude weet wat "dit" is. Alleen het scherm en welk
 * recept, welke taak, boodschap of kostenpost; één regel per app, zonder geschiedenis.
 * Claude vraagt het op met `get_open_screen` van de Thuis-connector.
 */
type AppId = keyof typeof apps
interface View {
  screen: string
  itemId: string | null
}

const SETTING = 'mini:claude-kijkt-mee'
/** Zo lang moet iets open staan voor het telt; wie langs kaarten veegt, stuurt niet elke kaart door. */
const SETTLE = 700
/** Blijft iets open staan, dan blijft het "net bekeken". */
const REPEAT = 60_000

const view = createStore<View | null>(null)
const allowed = createStore(localStorage.getItem(SETTING) !== 'uit')
let owner: { app: AppId; userId: string; householdId: string } | null = null
let timer: ReturnType<typeof setTimeout> | undefined

/** Mislukt het, dan is dat geen melding waard: de volgende keer klopt het weer. */
async function send() {
  clearTimeout(timer)
  const now = view.get()
  if (!supabase || !owner || !now || !allowed.get()) return
  const { app, userId, householdId } = owner
  await supabase.from('last_viewed').upsert({ user_id: userId, app, household_id: householdId, screen: now.screen, item_id: now.itemId })
}

const soon = () => {
  clearTimeout(timer)
  timer = setTimeout(send, SETTLE)
}

/** Vergeet wat er open stond; ook voor je uitlogt, want daarna mag het niet meer. */
export async function forgetViewing() {
  clearTimeout(timer)
  if (supabase && owner) await supabase.from('last_viewed').delete().eq('user_id', owner.userId).eq('app', owner.app)
}

/** Zet dit in elk scherm: wat staat er open, en om welk ding gaat het. */
export function useViewing(screen: string, itemId: string | null = null) {
  useFocusEffect(
    useCallback(() => {
      const now = view.get()
      if (now?.screen === screen && now.itemId === itemId) return
      view.set({ screen, itemId })
      if (AppState.currentState === 'active') soon()
    }, [screen, itemId]),
  )
}

/** Eén keer per app, in de schil. */
export function useViewingSync(app: AppId | undefined, userId: string | null, householdId: string | undefined) {
  useEffect(() => {
    if (!app || !userId || !householdId) return
    owner = { app, userId, householdId }
    soon()
    const beat = setInterval(() => AppState.currentState === 'active' && send(), REPEAT)
    // Bij het weggaan meteen: net dan wordt Claude geopend
    const sub = AppState.addEventListener('change', () => void send())
    return () => {
      owner = null
      clearTimeout(timer)
      clearInterval(beat)
      sub.remove()
    }
  }, [app, userId, householdId])
}

export const useViewingAllowed = () => useStore(allowed)

export function setViewingAllowed(on: boolean) {
  allowed.set(on)
  localStorage.setItem(SETTING, on ? 'aan' : 'uit')
  if (on) soon()
  else void forgetViewing()
}
