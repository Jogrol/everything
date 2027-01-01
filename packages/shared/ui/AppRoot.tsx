import { useEffect, type ReactNode } from 'react'
import { seedDemo } from '../lib/demo'
import type { apps } from '../lib/apps'
import { useLogSync } from '../lib/log'
import { initSession, useSession } from '../lib/session'
import { useViewingSync } from '../lib/viewing'
import { AppShell } from './AppShell'
import { Login, type LoginLook } from './Login'
import { SignOutSheet } from './SignOut'

seedDemo()

/** Gezamenlijke buitenkant van elke app met gegevens uit Thuis: de schil plus inloggen. */
export function AppRoot({ app, look, children }: { app: keyof typeof apps; look: LoginLook; children: ReactNode }) {
  const { ready, userId, household } = useSession()
  useEffect(() => void initSession(), [])
  useLogSync(app, userId)
  useViewingSync(app, userId, household?.id)
  return (
    <AppShell ready={ready}>
      {userId && household ? children : <Login look={look} />}
      <SignOutSheet />
    </AppShell>
  )
}
