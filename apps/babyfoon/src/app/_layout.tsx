import { AppShell } from '@mini/shared/ui/AppShell'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'

export default function Layout() {
  return (
    <AppShell calm>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.babyfoonGrond } }} />
    </AppShell>
  )
}
