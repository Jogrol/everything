import { useEffect } from 'react'
import { useSession } from '../lib/session'
import { createStore, useStore } from '../lib/store'
import { supabase } from '../lib/supabase'

export interface Member {
  user_id: string
  display_name: string
}

export const members = createStore<Member[]>([])
let loadedFor: string | null = null

async function load(householdId: string) {
  if (loadedFor === householdId) return
  loadedFor = householdId
  const key = `thuis:members:${householdId}`
  try {
    members.set(JSON.parse(localStorage.getItem(key) ?? '[]'))
  } catch {
    members.set([])
  }
  if (!supabase) return
  const { data } = await supabase.from('household_members').select('user_id, display_name').eq('household_id', householdId).order('joined_at')
  if (loadedFor !== householdId) return
  // Niet gelukt: bij de volgende start opnieuw
  if (!data) return void (loadedFor = null)
  members.set(data)
  localStorage.setItem(key, JSON.stringify(data))
}

/** Wie er in het huishouden zitten. "Voor wie" heeft pas zin als dat er meer dan één zijn. */
export function useMembers() {
  const { household, userId } = useSession()
  const all = useStore(members)
  const id = household?.id
  useEffect(() => {
    if (id) load(id)
    else loadedFor = null
  }, [id])

  return {
    /** Namen zoals ze op knoppen staan, jijzelf eerst. */
    people: [...all]
      .sort((a, b) => Number(b.user_id === userId) - Number(a.user_id === userId))
      .map((m) => [m.user_id, m.user_id === userId ? 'Voor mij' : m.display_name] as const),
    shared: all.length > 1,
    nameOf: (user: string) => (user === userId ? 'Voor mij' : `Voor ${all.find((m) => m.user_id === user)?.display_name ?? 'iemand anders'}`),
  }
}
