import { onActive } from '@mini/shared/lib/platform'
import { AppShell } from '@mini/shared/ui/AppShell'
import { ToastHost } from '@mini/shared/ui/ToastHost'
import { Stack, usePathname } from 'expo-router'
import { useEffect } from 'react'
import { AppState, View } from 'react-native'
import { Bladen } from '../components/Bladen'
import { usePalet } from '../components/kleur'
import { laadBieb } from '../spotify/bieb'
import { beginInlog, useInlog } from '../spotify/inlog'
import { lokaal } from '../spotify/lokaal'
import { kijkMee } from '../spotify/speler'

export default function Layout() {
  const { klaar, binnen } = useInlog()
  const { grond } = usePalet()
  const pad = usePathname()
  useEffect(() => void beginInlog(), [])
  useEffect(() => {
    if (!binnen) return
    void laadBieb()
    let stop: (() => void) | null = kijkMee()
    const terug = onActive(() => {
      void laadBieb()
      stop ??= kijkMee()
    })
    // Uit beeld: niets vragen en Spotify loslaten. De muziek speelt gewoon door.
    const weg = AppState.addEventListener('change', (stand) => {
      if (stand !== 'background') return
      stop?.()
      stop = null
      lokaal.los()
    })
    return () => {
      terug()
      weg.remove()
      stop?.()
    }
  }, [binnen])
  return (
    <AppShell ready={klaar}>
      <View style={{ flex: 1, backgroundColor: grond }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: grond } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Protected guard={binnen}>
            <Stack.Screen name="album/[id]" />
            <Stack.Screen name="lijst/[id]" />
            <Stack.Screen name="artiest/[id]" />
            <Stack.Screen name="zoek" options={{ animation: 'fade' }} />
            <Stack.Screen name="draaitafel" options={{ animation: 'slide_from_bottom' }} />
          </Stack.Protected>
        </Stack>
        <ToastHost atTop={pad === '/draaitafel'} />
        <Bladen />
      </View>
    </AppShell>
  )
}
