import { offAtFirst, useClaudeLine } from '@mini/shared/agent/line'
import { useScreenPath } from '@mini/shared/agent/screen'
import { onActive } from '@mini/shared/lib/platform'
import { AppShell } from '@mini/shared/ui/AppShell'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { acties } from '../acties'
import { planAchtergrond } from '../garmin/achtergrond'
import { useStand } from '../garmin/opslag'
import { begin, ververs } from '../garmin/sync'

// Gezondheid: Claude mag er pas bij als je dat zelf aanzet
offAtFirst()

export const unstable_settings = { initialRouteName: 'index' }

export default function Layout() {
  const { klaar, gekoppeld } = useStand()
  useEffect(() => void begin(), [])
  useScreenPath()
  useClaudeLine('polsslag', gekoppeld ? acties : undefined)
  useEffect(() => {
    if (!gekoppeld) return
    void ververs()
    void planAchtergrond()
    const terug = onActive(() => void ververs())
    const klok = setInterval(() => void ververs(), 5 * 60_000)
    return () => {
      terug()
      clearInterval(klok)
    }
  }, [gekoppeld])
  return (
    <AppShell ready={klaar}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.polsslagGrond } }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={gekoppeld}>
          <Stack.Screen name="sporten" options={{ animation: 'fade' }} />
          <Stack.Screen name="verloop" options={{ animation: 'fade' }} />
          <Stack.Screen name="loop/[id]" />
          <Stack.Screen name="slaap/[dag]" />
          <Stack.Screen name="koppel" options={{ animation: 'slide_from_bottom' }} />
        </Stack.Protected>
      </Stack>
    </AppShell>
  )
}
