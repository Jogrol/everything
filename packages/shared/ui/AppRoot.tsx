import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, type ReactNode } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { seedDemo } from '../lib/demo'
import { initSession, useSession } from '../lib/session'
import { Login, type LoginLook } from './Login'
import { fonts } from './Text'

SplashScreen.preventAutoHideAsync()
seedDemo()

/** Gezamenlijke buitenkant van elke app: lettertypen, toetsenbord, gebaren en inloggen. */
export function AppRoot({ look, children }: { look: LoginLook; children: ReactNode }) {
  const [loaded, fontError] = useFonts(fonts)
  const { ready, userId, household } = useSession()
  useEffect(() => void initSession(), [])

  const shown = (loaded || !!fontError) && ready
  useEffect(() => {
    if (shown) SplashScreen.hideAsync()
  }, [shown])
  if (!shown) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        {userId && household ? children : <Login look={look} />}
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}
