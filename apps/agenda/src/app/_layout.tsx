import { useClaudeLine } from '@mini/shared/agent/line'
import { seedDemo } from '@mini/shared/lib/demo'
import { useLogSync } from '@mini/shared/lib/log'
import { onActive } from '@mini/shared/lib/platform'
import { useSession } from '@mini/shared/lib/session'
import { AppShell } from '@mini/shared/ui/AppShell'
import { screens } from '@mini/shared/ui/motion'
import { color } from '@mini/shared/ui/theme'
import { day, ToneContext } from '@mini/shared/ui/tone'
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { acties } from '../acties'
import { Bladen } from '../components/Bladen'
import { begin, kijkWeer } from '../agenda/stand'

seedDemo()
const tone = { ...day, ground: color.agendaGrond, sheet: color.agendaGrond, pressed: color.agendaGrond }

/** Zonder inlogscherm: je agenda staat op de telefoon. Ben je in een van de andere apps ingelogd, dan doen Taken en Claude mee. */
export default function Layout() {
  useClaudeLine('agenda', acties)
  const { userId } = useSession()
  useLogSync('agenda', userId)
  useEffect(() => {
    void begin()
    kijkWeer()
    return onActive(kijkWeer)
  }, [])
  return (
    <AppShell>
      <ToneContext value={tone}>
        <Stack screenOptions={{ headerShown: false, ...screens.deeper, contentStyle: { backgroundColor: color.agendaGrond } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="dag" options={screens.opens} />
        </Stack>
        <Bladen />
      </ToneContext>
    </AppShell>
  )
}
