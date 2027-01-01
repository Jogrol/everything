import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ToastHost } from './ToastHost'
import { BAR_HEIGHT, barBottom } from './theme'
import { useTone } from './tone'

interface Props {
  children: ReactNode
  ground: string
  /** De zwevende balk: links een hulpmiddel van deze app, midden de meest gebruikte actie, rechts een andere app. */
  bar?: ReactNode
  /** Laat de inhoud onder de balk vervagen, voor schermen die scrollen. */
  fade?: string
  sheets?: ReactNode
  /** Hoeveel hoger de melding moet staan om niets te bedekken. */
  toastLift?: number
  /** Uit als de app de melding al boven alle schermen toont. */
  toast?: boolean
}

export function Screen({ children, ground, bar, fade, sheets, toastLift, toast = true }: Props) {
  const tone = useTone()
  const { bottom } = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: ground }}>
      <StatusBar style={tone.dark ? 'light' : 'dark'} />
      {children}
      {fade && <LinearGradient pointerEvents="none" colors={[`${fade}00`, fade]} locations={[0, 0.8]} style={[styles.fade, { height: barBottom(bottom) + 80 }]} />}
      {bar && <View style={[styles.bar, { bottom: barBottom(bottom), backgroundColor: tone.bar, boxShadow: tone.barShadow }]}>{bar}</View>}
      {toast && <ToastHost lift={toastLift} />}
      {sheets}
    </View>
  )
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: BAR_HEIGHT,
    padding: 7,
    borderRadius: BAR_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
})
