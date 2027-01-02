import { AppRoot } from '@mini/shared/ui/AppRoot'
import type { LoginLook } from '@mini/shared/ui/Login'
import { screens } from '@mini/shared/ui/motion'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'

const look: LoginLook = {
  name: 'Taken',
  returnTo: 'taken://login',
  ground: color.takenGrond,
  icon: 'taak',
  fill: color.taken,
  mark: color.white,
}

export default function Layout() {
  return (
    <AppRoot app="taken" look={look} actions={acties}>
      <Stack screenOptions={{ headerShown: false, ...screens.deeper, contentStyle: { backgroundColor: color.takenGrond } }} />
    </AppRoot>
  )
}
