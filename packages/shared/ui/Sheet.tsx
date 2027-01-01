import { useEffect, useState, type ReactNode } from 'react'
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { Title } from './Text'
import { color, ease, radius } from './theme'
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
  /** Kleur van het paneel, voor een donkere app. */
  fill?: string
  /** Tekstkleur van de titel. */
  ink?: string
}

/** Paneel van onderen: sluit met de terugknop, een tik ernaast of door het omlaag te vegen. */
export function Sheet(props: Props) {
  const [mounted, setMounted] = useState(props.open)
  if (props.open && !mounted) setMounted(true)
  return mounted ? <Panel {...props} onGone={() => setMounted(false)} /> : null
}

function Panel({ open, onClose, onGone, title, top, footer, children, fill, ink }: Props & { onGone: () => void }) {
  const insets = useSafeAreaInsets()
  const { height: screen } = useFrame()
  // Negatief zolang het toetsenbord open is
  const { height: keyboard } = useReanimatedKeyboardAnimation()
  const offset = useSharedValue(screen)
  const height = useSharedValue(screen)

  useEffect(() => {
    if (open) {
      offset.set(withTiming(0, { duration: 320, easing: ease }))
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose()
        return true
      })
      return () => back.remove()
    }
    Keyboard.dismiss()
    offset.set(withTiming(height.get(), { duration: 220 }, (done) => done && scheduleOnRN(onGone)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const drag = Gesture.Pan()
    .onUpdate((e) => offset.set(e.translationY < 0 ? e.translationY / 6 : e.translationY))
    .onEnd((e) => {
      if (e.translationY + e.velocityY * 0.2 > height.get() / 2) scheduleOnRN(onClose)
      else offset.set(withTiming(0, { duration: 300, easing: ease }))
    })

  const backdrop = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - offset.get() / height.get()) }))
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }))
  const room = useAnimatedStyle(() => ({
    paddingBottom: Math.max(insets.bottom, -keyboard.get()) + 20,
    maxHeight: screen - insets.top - 40,
  }))

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#17191B52' }, backdrop]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Sluit" accessibilityRole="button" />
      </Animated.View>
      <Animated.View onLayout={(e) => height.set(e.nativeEvent.layout.height)} style={[styles.panel, fill ? { backgroundColor: fill } : null, room, panel]}>
        <GestureDetector gesture={drag}>
          <View style={styles.header} collapsable={false}>
            {typeof title === 'string' ? <Title color={ink}>{title}</Title> : title}
          </View>
        </GestureDetector>
        {top && <View style={styles.top}>{top}</View>}
        <ScrollView style={styles.body} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 2, paddingBottom: 12, gap: 17 }} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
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
    backgroundColor: color.paper,
  },
  header: { paddingTop: 30, paddingHorizontal: 20, paddingBottom: 15 },
  top: { paddingHorizontal: 20, paddingBottom: 15 },
  body: { flexGrow: 0, flexShrink: 1 },
  footer: { paddingTop: 8, paddingHorizontal: 20, flexDirection: 'row', gap: 10 },
})
