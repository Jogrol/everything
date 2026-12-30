import { supabase } from '../lib/supabase'

/** Opent jumbo.com met een eenmalige code; het Thuis-script op jumbo.com vult daarmee het mandje. */
export async function openInJumbo(householdId: string) {
  const tab = window.open('about:blank', '_blank')
  const { data, error } = await supabase!.rpc('create_jumbo_handoff', { p_household_id: householdId })
  if (error || !data) {
    tab?.close()
    throw error ?? new Error('geen handoff')
  }
  const url = `https://www.jumbo.com/#thuis=${data as string}`
  if (tab) tab.location.href = url
  else location.href = url
}
