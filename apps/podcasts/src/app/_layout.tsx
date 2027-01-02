import { useClaudeLine } from '@mini/shared/agent/line'
import { useScreenPath } from '@mini/shared/agent/screen'
import { useLogSync } from '@mini/shared/lib/log'
import { onActive } from '@mini/shared/lib/platform'
import { useSession } from '@mini/shared/lib/session'
import { useStore } from '@mini/shared/lib/store'
import { AppShell } from '@mini/shared/ui/AppShell'
import { screens } from '@mini/shared/ui/motion'
import { color } from '@mini/shared/ui/theme'
import { ToastHost } from '@mini/shared/ui/ToastHost'
import { Stack, usePathname } from 'expo-router'
import { useEffect } from 'react'
import { AppState, View } from 'react-native'
import { acties } from '../acties'
import { volgBereik } from '../bereik'
import { Bladen } from '../components/Bladen'
import { Onderbalk } from '../components/Onderbalk'
import { ververs } from '../kast'
import { houdVoorraad } from '../ophalen'
import { sonos } from '../opslag'
import { beginSpeler, kijk } from '../speler'
import { beginMaken } from '../tekst/samenvatting'

export default function Layout() {
  const pad = usePathname()
  const { userId } = useSession()
  const speaker = useStore(sonos).op
  useScreenPath()
  useClaudeLine('podcasts', acties)
  useLogSync('podcasts', userId)
  useEffect(() => {
    beginSpeler()
    const kijkRond = () => void ververs().then(houdVoorraad)
    kijkRond()
    beginMaken()
    const uit = volgBereik()
    const terug = onActive(kijkRond)
    return () => {
      uit()
      terug()
    }
  }, [])
  // Met een speaker praten we alleen zolang je kijkt
  useEffect(() => {
    if (!speaker) return
    kijk(AppState.currentState !== 'background')
    const s = AppState.addEventListener('change', (stand) => kijk(stand === 'active'))
    return () => {
      s.remove()
      kijk(false)
    }
  }, [speaker])
  return (
    <AppShell calm>
      <View style={{ flex: 1, backgroundColor: color.podcastsGrond }}>
        <Stack screenOptions={{ headerShown: false, ...screens.deeper, contentStyle: { backgroundColor: color.podcastsGrond } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="speler" dangerouslySingular options={screens.opens} />
          <Stack.Screen name="leesmee" dangerouslySingular options={screens.over} />
          <Stack.Screen name="podcast/[id]" dangerouslySingular options={screens.opens} />
          <Stack.Screen name="login" options={{ animation: 'none' }} />
        </Stack>
        <Onderbalk />
        <ToastHost atTop={pad === '/speler' || pad === '/leesmee'} lift={pad === '/speler' || pad === '/leesmee' ? 58 : 0} />
        <Bladen />
      </View>
    </AppShell>
  )
}
