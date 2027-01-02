import { useClaudeLine } from '@mini/shared/agent/line'
import { useScreenPath } from '@mini/shared/agent/screen'
import { useLogSync } from '@mini/shared/lib/log'
import { onActive } from '@mini/shared/lib/platform'
import { useSession } from '@mini/shared/lib/session'
import { AppShell } from '@mini/shared/ui/AppShell'
import { screens } from '@mini/shared/ui/motion'
import { color } from '@mini/shared/ui/theme'
import { ToastHost } from '@mini/shared/ui/ToastHost'
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { acties } from '../acties'
import { Bladen } from '../components/Bladen'
import { ververs } from '../stand'

export const unstable_settings = { initialRouteName: 'index' }

export default function Layout() {
  useScreenPath()
  useClaudeLine('doek', acties)
  const { userId } = useSession()
  useLogSync('doek', userId)
  useEffect(() => {
    void ververs()
    return onActive(() => void ververs())
  }, [])
  return (
    <AppShell>
      <View style={{ flex: 1, backgroundColor: color.doekGrond }}>
        <Stack screenOptions={{ headerShown: false, ...screens.beside, orientation: 'portrait_up', contentStyle: { backgroundColor: color.doekGrond } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="buurt" dangerouslySingular />
          <Stack.Screen name="bewaard" dangerouslySingular />
          <Stack.Screen name="film" dangerouslySingular options={{ orientation: 'landscape', navigationBarHidden: true, contentStyle: { backgroundColor: '#000' } }} />
        </Stack>
        <ToastHost />
        <Bladen />
      </View>
    </AppShell>
  )
}
