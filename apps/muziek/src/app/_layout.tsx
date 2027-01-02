import { useClaudeLine } from '@mini/shared/agent/line'
import { useScreenPath } from '@mini/shared/agent/screen'
import { useLogSync } from '@mini/shared/lib/log'
import { onActive } from '@mini/shared/lib/platform'
import { useSession } from '@mini/shared/lib/session'
import { AppShell } from '@mini/shared/ui/AppShell'
import { screens } from '@mini/shared/ui/motion'
import { ToastHost } from '@mini/shared/ui/ToastHost'
import { day, night, ToneContext } from '@mini/shared/ui/tone'
import { Stack, usePathname } from 'expo-router'
import { useEffect } from 'react'
import { AppState, useColorScheme, View } from 'react-native'
import { acties } from '../claude/acties'
import { Balk } from '../components/Balk'
import { Bladen } from '../components/Bladen'
import { laadBieb } from '../spotify/bieb'
import { beginInlog, useInlog } from '../spotify/inlog'
import { lokaal } from '../spotify/lokaal'
import { useOntdekBijhouden } from '../spotify/ontdek'
import { kijkMee } from '../spotify/speler'

export default function Layout() {
  const tone = useColorScheme() === 'dark' ? night : day
  const { klaar, binnen } = useInlog()
  const pad = usePathname()
  useEffect(() => void beginInlog(), [])
  useScreenPath()
  useClaudeLine('muziek', acties)
  const { userId } = useSession()
  useLogSync('muziek', userId)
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
      <ToneContext value={tone}>
        <View style={{ flex: 1, backgroundColor: tone.ground }}>
          <Stack screenOptions={{ headerShown: false, ...screens.deeper, contentStyle: { backgroundColor: tone.ground } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Protected guard={binnen}>
              <Stack.Screen name="ontdek" dangerouslySingular />
              <Stack.Screen name="bibliotheek" dangerouslySingular />
              <Stack.Screen name="album/[id]" dangerouslySingular options={screens.opens} />
              <Stack.Screen name="lijst/[id]" dangerouslySingular options={screens.opens} />
              <Stack.Screen name="artiest/[id]" dangerouslySingular />
              <Stack.Screen name="zoek" options={screens.beside} />
              {/* Nooit twee draaitafels op elkaar, ook niet als je vanaf de draaitafel verder bladert */}
              <Stack.Screen name="draaitafel" dangerouslySingular options={screens.opens} />
            </Stack.Protected>
          </Stack>
          <Balk />
          <ToastHost atTop={pad === '/draaitafel'} />
          <Bladen />
          {binnen && <Ontdekt />}
        </View>
      </ToneContext>
    </AppShell>
  )
}

/** Pas als je binnen bent, want zonder Spotify valt er niets op te zoeken. */
function Ontdekt() {
  useOntdekBijhouden()
  return null
}
