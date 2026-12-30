import { Linking } from 'react-native'
import { supabase } from '../lib/supabase'

/** Opent jumbo.com met een eenmalige code; het Thuis-script op jumbo.com vult daarmee het mandje. */
export async function openInJumbo(householdId: string) {
  const { data, error } = await supabase!.rpc('create_jumbo_handoff', { p_household_id: householdId })
  if (error || !data) throw error ?? new Error('geen handoff')
  await Linking.openURL(`https://www.jumbo.com/#thuis=${data as string}`)
}
