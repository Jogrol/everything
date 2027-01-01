import { AppRoot } from '@mini/shared/ui/AppRoot'
import type { LoginLook } from '@mini/shared/ui/Login'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { JumboWeb } from '../jumbo/JumboWeb'

const look: LoginLook = {
  name: 'Boodschappen',
  returnTo: 'boodschappen://login',
  ground: color.boodschappenGrond,
  icon: 'lijst',
  fill: color.boodschappen,
  mark: color.ink,
}

export default function Layout() {
  return (
    <AppRoot app="boodschappen" look={look}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.boodschappenGrond } }} />
      <JumboWeb />
    </AppRoot>
  )
}
