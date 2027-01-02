import 'expo-sqlite/localStorage/install'
import { samen } from '@mini/samen'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import { oneLogin } from './oneLogin'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

export const storageKey = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : ''
/** null in een browser en in de demo: dan heeft elke app zijn eigen login. */
export const shared = url && samen ? oneLogin(samen, storageKey, localStorage) : null

/** null = demo-modus: verzonnen voorbeelden die alleen op dit toestel staan. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { storage: shared?.storage ?? localStorage, storageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        ...(shared ? { global: { fetch: shared.fetch } } : {}),
      })
    : null

export const isDemo = supabase === null

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase?.auth.startAutoRefresh()
  else supabase?.auth.stopAutoRefresh()
})
