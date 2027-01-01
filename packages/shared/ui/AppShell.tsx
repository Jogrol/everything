import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, type ReactNode } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { useUpdates } from '../lib/updates'
import { fonts } from './Text'

SplashScreen.preventAutoHideAsync()
SplashScreen.setOptions({ duration: 260, fade: true })

/** Lettertypen, toetsenbord, gebaren en updates; ook los te gebruiken door een app zonder Thuis-login. `calm`: zie `useUpdates`. */
export function AppShell({ ready = true, calm, children }: { ready?: boolean; calm?: boolean; children: ReactNode }) {
  useUpdates(calm)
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
