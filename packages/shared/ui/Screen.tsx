import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ToastHost } from './ToastHost'
import { FloatingBar } from './Bar'
import { Opening, useBehind, type useOpening } from './Opening'
import { barBottom } from './theme'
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
  /** Uit `useOpening`, voor een scherm met `screens.opens`. De inhoud groeit uit de kaart, de balk blijft staan waar hij stond. */
  opening?: ReturnType<typeof useOpening>['opening']
}

export function Screen({ children, ground, bar, fade, sheets, toastLift, toast = true, opening }: Props) {
  const tone = useTone()
  const { bottom } = useSafeAreaInsets()
  const back = useBehind(opening)
  const body = (
    <Animated.View style={[{ flex: 1 }, back]}>
      {children}
      {fade && <LinearGradient pointerEvents="none" colors={[`${fade}00`, fade]} locations={[0, 0.8]} style={[styles.fade, { height: barBottom(bottom) + 80 }]} />}
    </Animated.View>
  )
  return (
    <View style={{ flex: 1, backgroundColor: opening ? undefined : ground }}>
      <StatusBar style={tone.dark ? 'light' : 'dark'} />
      {opening ? (
        <Opening opening={opening} ground={ground}>
          {body}
        </Opening>
      ) : (
        body
      )}
      <FloatingBar>{bar}</FloatingBar>
      {toast && <ToastHost lift={toastLift} />}
      {sheets}
    </View>
  )
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
})
