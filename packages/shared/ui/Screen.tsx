import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ToastHost } from './ToastHost'
import { BAR } from './theme'

interface Props {
  children: ReactNode
  /** De drie knoppen: links een hulpmiddel van deze app, midden de meest gebruikte actie, rechts de andere app. */
  bar: ReactNode
  /** Waar de inhoud onderin naar vervaagt als die onder de balk door loopt. */
  fade?: string
  sheets?: ReactNode
  statusBar?: 'dark' | 'light'
}

export function Screen({ children, bar, fade, sheets, statusBar = 'dark' }: Props) {
  const { bottom } = useSafeAreaInsets()
  const row = [styles.bar, { height: BAR + bottom, paddingBottom: 6 + bottom }]
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={statusBar} />
      {children}
      {fade ? (
        <LinearGradient colors={[`${fade}00`, fade, fade]} locations={[0, 0.4, 1]} style={row}>
          {bar}
        </LinearGradient>
      ) : (
        <View style={row}>{bar}</View>
      )}
      <ToastHost />
      {sheets}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
})
