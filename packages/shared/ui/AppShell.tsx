import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, type ReactNode } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { fonts } from './Text'

SplashScreen.preventAutoHideAsync()

/** Lettertypen, toetsenbord en gebaren; ook los te gebruiken door een app zonder Thuis-login. */
export function AppShell({ ready = true, children }: { ready?: boolean; children: ReactNode }) {
  const [loaded, fontError] = useFonts(fonts)
  const shown = (loaded || !!fontError) && ready
  useEffect(() => {
    if (shown) SplashScreen.hideAsync()
  }, [shown])
  if (!shown) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>{children}</KeyboardProvider>
    </GestureHandlerRootView>
  )
}
