import { AppRoot } from '@mini/shared/ui/AppRoot'
import type { LoginLook } from '@mini/shared/ui/Login'
import { screens } from '@mini/shared/ui/motion'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'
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
    <AppRoot app="boodschappen" look={look} actions={acties}>
      <Stack screenOptions={{ headerShown: false, ...screens.deeper, contentStyle: { backgroundColor: color.boodschappenGrond } }} />
      <JumboWeb />
    </AppRoot>
  )
}
