import { AppRoot } from '@mini/shared/ui/AppRoot'
import type { LoginLook } from '@mini/shared/ui/Login'
import { screens } from '@mini/shared/ui/motion'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'

const look: LoginLook = {
  name: 'Recepten',
  returnTo: 'recepten://login',
  ground: '#F7F5F3',
  icon: 'pan',
  fill: color.recepten,
  mark: color.white,
}

export const unstable_settings = { initialRouteName: 'index' }

export default function Layout() {
  return (
    <AppRoot app="recepten" look={look} actions={acties}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.receptenGrond } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="ontdek" options={screens.beside} />
        <Stack.Screen name="alle" options={screens.beside} />
        <Stack.Screen name="r/[id]" options={screens.opens} />
      </Stack>
    </AppRoot>
  )
}
