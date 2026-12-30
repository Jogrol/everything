import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, type ReactNode } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { seedDemo } from '../lib/demo'
import { initSession, useSession } from '../lib/session'
import { Login, type LoginLook } from './Login'
import { ToastColor } from './ToastHost'

SplashScreen.preventAutoHideAsync()
seedDemo()

/** Gezamenlijke buitenkant van elke app: lettertypen, toetsenbord, gebaren en inloggen. */
export function AppRoot({ look, toast, children }: { look: LoginLook; toast: string; children: ReactNode }) {
  const [loaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    BricolageTitle: require('../fonts/BricolageTitle.ttf'),
  })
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
        <ToastColor value={toast}>{userId && household ? children : <Login look={look} />}</ToastColor>
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}
