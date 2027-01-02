import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { createStore } from '../lib/store'
import { Round } from './Buttons'
import { Icon } from './Icon'
import { move, settle } from './motion'
import { fold, grow, takePressed } from './Opening'
import { Title, Txt } from './Text'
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

/**
 * Paneel van onderen: sluit met de terugknop, een tik ernaast of door het omlaag te vegen. Opent een plusknop het, dan groeit
 * het uit die knop: de plus wordt een kruis om te sluiten, en het paneel krimpt er weer in terug.
 */
export function Sheet(props: Props) {
  const [mounted, setMounted] = useState(props.open)
  if (props.open && !mounted) setMounted(true)
  return mounted ? <Panel {...props} onGone={() => setMounted(false)} /> : null
}

function Panel({ open, onClose, onGone, title, top, footer, children }: Props & { onGone: () => void }) {
  const tone = useTone()
  const insets = useSafeAreaInsets()
  const { height: screen, width } = useFrame()
  const [button] = useState(takePressed)
  /** Hoe ver het paneel uit de knop gegroeid is; zonder knop doet `offset` het werk. */
  const v = useSharedValue(button ? 0 : 1)
  // Negatief zolang het toetsenbord open is
  const { height: keyboard } = useReanimatedKeyboardAnimation()
  const offset = useSharedValue(button ? 0 : screen)
  const height = useSharedValue(screen)

  const measured = useRef(false)
  const onBack = useRef(onClose)
  onBack.current = onClose

  // Pas beginnen als de hoogte bekend is: anders is een laag paneel het grootste deel van de beweging nog buiten beeld
  function onLayout(now: number) {
    height.set(now)
    if (measured.current) return
    measured.current = true
    if (button) return v.set(withSpring(1, grow))
    offset.set(now)
    offset.set(withSpring(0, settle))
  }

  useEffect(() => {
    if (open) {
      if (measured.current) {
        offset.set(withSpring(0, settle))
        v.set(withSpring(1, grow))
      }
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack.current()
        return true
      })
      return () => back.remove()
    }
    Keyboard.dismiss()
    if (button) v.set(withTiming(0, fold, (done) => done && scheduleOnRN(onGone)))
    else offset.set(withTiming(height.get(), { ...move, duration: 220 }, (done) => done && scheduleOnRN(onGone)))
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
    .onUpdate((e) => {
      const down = Math.max(0, e.translationY)
      if (button) v.set(Math.max(0.05, 1 - down / (height.get() * 1.1)))
      offset.set(e.translationY < 0 ? e.translationY / 6 : button ? 0 : down)
    })
    .onEnd((e) => {
      if (e.translationY + e.velocityY * 0.2 > height.get() / 2) scheduleOnRN(onClose)
      else {
        offset.set(withSpring(0, settle))
        v.set(withSpring(1, grow))
      }
    })

  const below = useAnimatedStyle(() => ({ height: Math.max(0, -offset.get()) }))
  const backdrop = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, v.get()) - Math.max(0, offset.get()) / height.get()) }))
  // Het venster groeit van de knop naar het paneel; eenmaal open doet het niets meer en volgt het paneel zelf het toetsenbord
  const window = useAnimatedStyle(() => {
    const t = Math.min(1, v.get())
    if (!button || t > 0.999) return { left: 0, top: 0, width, height: screen, borderRadius: 0 }
    return {
      left: button.x * (1 - t),
      top: button.y + (screen - height.get() - button.y) * t,
      width: button.width + (width - button.width) * t,
      height: button.height + (height.get() - button.height) * t,
      borderRadius: button.radius + (radius.sheet - button.radius) * t,
    }
  })
  const { sheet } = tone
  const panel = useAnimatedStyle(() => {
    const t = Math.min(1, v.get())
    if (!button || t > 0.999) return { backgroundColor: sheet, transform: [{ translateX: 0 }, { translateY: offset.get() }] }
    return {
      backgroundColor: interpolateColor(t, [0, 0.45], [button.fill, sheet]),
      transform: [{ translateX: ((button.width - width) * (1 - t)) / 2 }, { translateY: (height.get() - button.height) * (1 - t) + offset.get() }],
    }
  })
  const arrive = useAnimatedStyle(() => ({ opacity: button ? Math.max(0, Math.min(1, (v.get() - 0.35) / 0.4)) : 1 }))
  const word = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - v.get() * 4) }))
  // Midden naast een grote titel; een kleine titel heeft vaak meteen een veld eronder
  const crossTop = typeof title === 'string' ? 24 : 12
  // De plus vliegt van zijn plek in de knop naar de hoek en draait een kruis
  const cross = useAnimatedStyle(() => {
    const t = Math.min(1, v.get())
    if (!button) return { transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '45deg' }] }
    const x = button.icon.x + button.icon.width / 2 - button.x - button.width / 2 - (width / 2 - CROSS / 2 - 16)
    const y = button.icon.y + button.icon.height / 2 - button.y - (crossTop + CROSS / 2)
    return { transform: [{ translateX: x * (1 - t) }, { translateY: y * (1 - t) }, { rotate: `${45 * t}deg` }] }
  })
  const light = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - v.get() * 2.5) }))
  const dark = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 2.5) }))
  const room = useAnimatedStyle(() => ({
    paddingBottom: Math.max(insets.bottom, -keyboard.get()) + 20,
    maxHeight: screen - insets.top - 40,
  }))

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.veil }, backdrop]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Sluit" accessibilityRole="button" />
      </Animated.View>
      <Animated.View pointerEvents="box-none" style={[styles.window, window]}>
        <Animated.View onLayout={(e) => onLayout(e.nativeEvent.layout.height)} style={[styles.panel, { width }, room, panel]}>
          <Animated.View style={[styles.inside, arrive]}>
            <GestureDetector gesture={drag}>
              <View style={[styles.header, button && { paddingRight: CROSS + 28 }]} collapsable={false}>
                {typeof title === 'string' ? <Title>{title}</Title> : title}
              </View>
            </GestureDetector>
            {top && <View style={styles.top}>{top}</View>}
            <ScrollView style={styles.body} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 2, paddingBottom: 12, gap: 17 }} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
            {footer && <View style={styles.footer}>{footer}</View>}
          </Animated.View>
          {button && (
            <>
              <Animated.View style={[styles.cross, { top: crossTop }, arrive]}>
                <Round label="Sluit" icon="plus" ink="transparent" box={CROSS} fill={tone.pale} onPress={onClose} />
              </Animated.View>
              <Animated.View pointerEvents="none" style={[styles.cross, { top: crossTop }, cross]}>
                <Animated.View style={dark}>
                  <Icon name="plus" size={21} />
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, styles.middle, light]}>
                  <Icon name="plus" size={21} color={button.ink} />
                </Animated.View>
              </Animated.View>
            </>
          )}
          <Animated.View pointerEvents="none" style={[styles.below, { backgroundColor: tone.sheet }, below]} />
        </Animated.View>
        {button && (
          <Animated.View pointerEvents="none" style={[styles.word, { width: button.width, height: button.height }, word]}>
            <Txt weight={550} color={button.ink} numberOfLines={1}>
              {button.label}
            </Txt>
          </Animated.View>
        )}
      </Animated.View>
    </View>
  )
}

const CROSS = 44

const styles = StyleSheet.create({
  window: { position: 'absolute', overflow: 'hidden' },
  inside: { flexShrink: 1 },
  cross: { position: 'absolute', right: 16, width: CROSS, height: CROSS, alignItems: 'center', justifyContent: 'center' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  /** Het woord op de knop, met de ruimte van de plus ervoor. */
  word: { position: 'absolute', left: 0, top: 0, paddingLeft: 30, alignItems: 'center', justifyContent: 'center' },
  panel: {
    position: 'absolute',
    left: 0,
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
