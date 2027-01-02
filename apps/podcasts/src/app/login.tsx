import { Redirect, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { rondAf } from '../spotify/koppel'

/** Hier keert Spotify terug, met een code in het adres. */
export default function Login() {
  const { code, state, error } = useLocalSearchParams<{ code?: string; state?: string; error?: string }>()
  useEffect(() => void rondAf({ code, state, error }), [code, state, error])
  return <Redirect href="/koppel" />
}
