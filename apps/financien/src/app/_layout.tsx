import { AppRoot } from '@mini/shared/ui/AppRoot'
import type { LoginLook } from '@mini/shared/ui/Login'
import { screens } from '@mini/shared/ui/motion'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'

const look: LoginLook = {
  name: 'Financiën',
  returnTo: 'financien://login',
  ground: color.financienGrond,
  icon: 'euro',
  fill: color.financien,
  mark: color.white,
}

export const unstable_settings = { initialRouteName: 'index' }

export default function Layout() {
  return (
    <AppRoot app="financien" look={look} actions={acties}>
      <Stack screenOptions={{ headerShown: false, ...screens.beside, contentStyle: { backgroundColor: color.financienGrond } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="blok/[id]" options={screens.opens} />
        <Stack.Screen name="alle" />
      </Stack>
    </AppRoot>
  )
}
