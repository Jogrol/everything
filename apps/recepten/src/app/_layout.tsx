import { AppRoot } from '@mini/shared/ui/AppRoot'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'

const look = { name: 'Recepten', returnTo: 'recepten://login', ground: color.receptenGrond, card: color.recepten, ink: color.white }

export const unstable_settings = { initialRouteName: 'index' }

export default function Layout() {
  return (
    <AppRoot look={look} toast={color.boodschappen}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.receptenGrond } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="alle" options={{ animation: 'fade' }} />
        <Stack.Screen name="r/[id]" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </AppRoot>
  )
}
