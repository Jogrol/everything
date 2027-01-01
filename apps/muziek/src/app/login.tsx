import { toast } from '@mini/shared/lib/toast'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { rondAf } from '../spotify/inlog'

/** Hier komt Spotify terug na het inloggen: muziek://login */
export default function Login() {
  const { code, state, error } = useLocalSearchParams<{ code?: string; state?: string; error?: string }>()
  const router = useRouter()
  useEffect(() => {
    void rondAf({ code, state, error }).then((mis) => {
      if (mis) toast(mis, undefined, 6000)
      router.replace('/')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- één keer per code
  }, [code, state, error])
  return null
}
