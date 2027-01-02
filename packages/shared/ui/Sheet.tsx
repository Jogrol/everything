import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { createStore } from '../lib/store'
import { move, settle } from './motion'
import { Title } from './Text'
import { color, radius } from './theme'
import { useTone } from './tone'
import { useFrame } from './useFrame'

interface Props {
  open: boolean
  onClose: () => void
  title: ReactNode
  /** Vast bovenaan, bijvoorbeeld een aantal. */
  top?: ReactNode
  /** Vast onderaan, boven het toetsenbord. */
  footer?: ReactNode
  children: ReactNode
}

/** Hoeveel panelen er open staan, voor wat erboven zou liggen. */
export const openSheets = createStore(0)

/** Paneel van onderen: sluit met de terugknop, een tik ernaast of door het omlaag te vegen. */
export function Sheet(props: Props) {
  const [mounted, setMounted] = useState(props.open)
  if (props.open && !mounted) setMounted(true)
  return mounted ? <Panel {...props} onGone={() => setMounted(false)} /> : null
}

function Panel({ open, onClose, onGone, title, top, footer, children }: Props & { onGone: () => void }) {
  const tone = useTone()
  const insets = useSafeAreaInsets()
  const { height: screen } = useFrame()
  // Negatief zolang het toetsenbord open is
  const { height: keyboard } = useReanimatedKeyboardAnimation()
  const offset = useSharedValue(screen)
  const height = useSharedValue(screen)

  const measured = useRef(false)
  const onBack = useRef(onClose)
  onBack.current = onClose

  // Pas beginnen als de hoogte bekend is: anders is een laag paneel het grootste deel van de beweging nog buiten beeld
  function onLayout(now: number) {
    height.set(now)
    if (measured.current) return
    measured.current = true
    offset.set(now)
    offset.set(withSpring(0, settle))
  }

  useEffect(() => {
    if (open) {
      if (measured.current) offset.set(withSpring(0, settle))
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack.current()
        return true
      })
      return () => back.remove()
    }
    Keyboard.dismiss()
    offset.set(withTiming(height.get(), { ...move, duration: 220 }, (done) => done && scheduleOnRN(onGone)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    openSheets.set(openSheets.get() + 1)
    return () => openSheets.set(openSheets.get() - 1)
  }, [open])

  const drag = Gesture.Pan()
    // Onder het sluiten vastpakken zou het paneel laten staan
    .enabled(open)
    .onUpdate((e) => offset.set(e.translationY < 0 ? e.translationY / 6 : e.translationY))
    .onEnd((e) => {
      if (e.translationY + e.velocityY * 0.2 > height.get() / 2) scheduleOnRN(onClose)
      else offset.set(withSpring(0, settle))
    })

  const below = useAnimatedStyle(() => ({ height: Math.max(0, -offset.get()) }))
  const backdrop = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - offset.get() / height.get()) }))
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }))
  const room = useAnimatedStyle(() => ({
    paddingBottom: Math.max(insets.bottom, -keyboard.get()) + 20,
    maxHeight: screen - insets.top - 40,
  }))

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.veil }, backdrop]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Sluit" accessibilityRole="button" />
      </Animated.View>
      <Animated.View onLayout={(e) => onLayout(e.nativeEvent.layout.height)} style={[styles.panel, { backgroundColor: tone.sheet }, room, panel]}>
        <GestureDetector gesture={drag}>
          <View style={styles.header} collapsable={false}>
            {typeof title === 'string' ? <Title>{title}</Title> : title}
          </View>
        </GestureDetector>
        {top && <View style={styles.top}>{top}</View>}
        <ScrollView style={styles.body} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 2, paddingBottom: 12, gap: 17 }} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
        <Animated.View pointerEvents="none" style={[styles.below, { backgroundColor: tone.sheet }, below]} />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  /** Wat je ziet als je het paneel omhoog trekt. */
  below: { position: 'absolute', left: 0, right: 0, top: '100%' },
  header: { paddingTop: 30, paddingHorizontal: 20, paddingBottom: 15 },
  top: { paddingHorizontal: 20, paddingBottom: 15 },
  body: { flexGrow: 0, flexShrink: 1 },
  footer: { paddingTop: 8, paddingHorizontal: 20, flexDirection: 'row', gap: 10 },
})
