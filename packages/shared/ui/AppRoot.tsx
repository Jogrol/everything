import type { ReactNode } from 'react'
import type { AnyAction } from '../agent/define'
import { useClaudeLine } from '../agent/line'
import { useScreenPath } from '../agent/screen'
import { seedDemo } from '../lib/demo'
import type { apps } from '../lib/apps'
import { useLogSync } from '../lib/log'
import { useSession } from '../lib/session'
import { useViewingSync } from '../lib/viewing'
import { AppShell } from './AppShell'
import { Login, type LoginLook } from './Login'
import { SignOutSheet } from './SignOut'

seedDemo()

/** Gezamenlijke buitenkant van elke app met gegevens uit Thuis: de schil, inloggen, en met `actions` Claude die de app bedient. */
export function AppRoot({ app, look, actions, children }: { app: keyof typeof apps; look: LoginLook; actions?: readonly AnyAction[]; children: ReactNode }) {
  const { ready, userId, household } = useSession()
  useClaudeLine(app, actions)
  useScreenPath()
  useLogSync(app, userId)
  useViewingSync(app, userId, household?.id)
  return (
    <AppShell ready={ready}>
      {userId && household ? children : <Login look={look} />}
      <SignOutSheet />
    </AppShell>
  )
}
