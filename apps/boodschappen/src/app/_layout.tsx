import { AppRoot } from '@mini/shared/ui/AppRoot'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'

const look = { name: 'Boodschappen', returnTo: 'boodschappen://login', ground: color.boodschappenGrond, card: color.boodschappen, ink: color.ink }

export default function Layout() {
  return (
    <AppRoot look={look} toast={color.white}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.boodschappenGrond } }} />
    </AppRoot>
  )
}
