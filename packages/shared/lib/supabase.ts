import 'expo-sqlite/localStorage/install'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { AppState } from 'react-native'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

/** null = demo-modus: verzonnen voorbeelden die alleen op dit toestel staan. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { storage: localStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      })
    : null

export const isDemo = supabase === null

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase?.auth.startAutoRefresh()
  else supabase?.auth.stopAutoRefresh()
})
