import { useClaudeLine } from '@mini/shared/agent/line'
import { AppShell } from '@mini/shared/ui/AppShell'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../claude/acties'

export default function Layout() {
  useClaudeLine('landjepik', acties)
  return (
    <AppShell>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.landjepikGrond } }} />
    </AppShell>
  )
}
