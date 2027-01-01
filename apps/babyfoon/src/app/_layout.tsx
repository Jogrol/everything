import { useClaudeLine } from '@mini/shared/agent/line'
import { useStore } from '@mini/shared/lib/store'
import { AppShell } from '@mini/shared/ui/AppShell'
import { color } from '@mini/shared/ui/theme'
import { Stack } from 'expo-router'
import { acties } from '../acties'
import { rol } from '../lijn/keuzes'

export default function Layout() {
  // De telefoon bij de baby luistert nooit naar opdrachten, ook niet als daar hetzelfde account op staat
  const bijBaby = useStore(rol) === 'baby'
  useClaudeLine('babyfoon', bijBaby ? undefined : acties)
  return (
    <AppShell calm>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.babyfoonGrond } }} />
    </AppShell>
  )
}
