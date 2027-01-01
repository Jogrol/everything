import { AppRoot } from '@mini/shared/ui/AppRoot'
import type { LoginLook } from '@mini/shared/ui/Login'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'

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
    <AppRoot app="taken" look={look}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.takenGrond } }} />
    </AppRoot>
  )
}
