import { useClaudeLine } from '@mini/shared/agent/line'
import { AppShell } from '@mini/shared/ui/AppShell'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'

export default function Layout() {
  useClaudeLine('podcasts', acties)
  return (
    <AppShell>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.podcastsGrond } }} />
    </AppShell>
  )
}
