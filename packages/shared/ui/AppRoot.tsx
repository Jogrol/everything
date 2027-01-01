import { useEffect, type ReactNode } from 'react'
import { seedDemo } from '../lib/demo'
import { initSession, useSession } from '../lib/session'
import { AppShell } from './AppShell'
import { Login, type LoginLook } from './Login'

seedDemo()

/** Gezamenlijke buitenkant van elke app met gegevens uit Thuis: de schil plus inloggen. */
export function AppRoot({ look, children }: { look: LoginLook; children: ReactNode }) {
  const { ready, userId, household } = useSession()
  useEffect(() => void initSession(), [])
  return <AppShell ready={ready}>{userId && household ? children : <Login look={look} />}</AppShell>
}
