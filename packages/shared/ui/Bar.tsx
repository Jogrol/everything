import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { makeMutable, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { Round } from './Buttons'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { move, settle, spring, Tap } from './motion'
import { Txt } from './Text'
import { BAR_HEIGHT, barBottom } from './theme'
import { useTone } from './tone'
import { useFrame } from './useFrame'

/**
 * De zwevende balk onderin. Elk scherm tekent zijn eigen balk op dezelfde plek; wat hieronder buiten de onderdelen staat,
 * onthoudt hoe de vorige eruitzag. Zo lijkt het één balk die van scherm naar scherm meegaat.
 */
let up = false

/** Komt van onderen op als er nog geen balk was, en zakt weg als `children` leeg wordt. */
export function FloatingBar({ children }: { children: ReactNode }) {
  const tone = useTone()
  const { bottom } = useSafeAreaInsets()
  const show = !!children
  const [here, setHere] = useState(show)
  if (show && !here) setHere(true)
  const last = useRef(children)
  if (show) last.current = children
  const v = useSharedValue(show && up ? 1 : 0)
  const had = useRef(false)
  useEffect(() => {
    // Een scherm zonder balk verandert niets aan wat er op het vorige stond
    if (!show && !had.current) return
    had.current = show
    if (show) v.set(up ? withSpring(1, settle) : withDelay(80, withSpring(1, settle)))
    else v.set(withTiming(0, move, (done) => done && scheduleOnRN(setHere, false)))
    up = show
  }, [show, v])
  const down = BAR_HEIGHT + barBottom(bottom) + 30
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.get()) * down }] }))
  if (!here) return null
  return (
    <Animated.View pointerEvents={show ? 'auto' : 'none'} style={[styles.bar, { bottom: barBottom(bottom), backgroundColor: tone.bar, boxShadow: tone.barShadow }, rise]}>
      {last.current}
    </Animated.View>
  )
}

const icons: Record<string, IconName> = {}

/** Een ronde knop waarvan de tekening per scherm wisselt. Hij draait van de tekening op het vorige scherm naar die van dit scherm. */
export function BarRound({ place, icon, ...rest }: ComponentProps<typeof Round> & { place: 'links' | 'rechts' }) {
  const [from, setFrom] = useState({ icon: icons[place], n: 0 })
  const first = useRef(true)
  useFocusEffect(
    useCallback(() => {
      const was = icons[place]
      icons[place] = icon
      if (first.current) first.current = false
      else if (was && was !== icon) setFrom((f) => ({ icon: was, n: f.n + 1 }))
    }, [place, icon]),
  )
  return <Round key={from.n} icon={icon} from={from.icon} {...rest} />
}

/** Een knop in de balk die er niet altijd is: maakt ruimte als hij komt en geeft die terug als hij gaat. */
export function BarPart({ show, children }: { show: boolean; children: ReactNode }) {
  const [here, setHere] = useState(show)
  if (show && !here) setHere(true)
  const v = useSharedValue(show ? 1 : 0)
  useEffect(() => {
    if (show) v.set(withSpring(1, settle))
    else v.set(withTiming(0, move, (done) => done && scheduleOnRN(setHere, false)))
  }, [show, v])
  const room = useAnimatedStyle(() => ({ flexGrow: v.get(), opacity: v.get(), marginRight: (v.get() - 1) * GAP }))
  return here && <Animated.View style={[styles.part, room]}>{children}</Animated.View>
}

/** Waar het donkere vlak staat, voor alle schermen tegelijk: zo lopen de balk die gaat en de balk die komt gelijk. Een app heeft één rij tabs; -1 is nog niet bekend. */
const at = makeMutable(-1)
const SMALL = 74
const GAP = 4
const ICON = 25

/** De hoofdschermen van een app. Het donkere vlak glijdt naar het scherm dat je kiest, en de naam schuift eronder open. */
export function BarTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly (readonly [id: T, label: string, icon: IconName])[]; value: T; onChange: (id: T) => void }) {
  const tone = useTone()
  const { width } = useFrame()
  const index = tabs.findIndex(([id]) => id === value)
  const wide = width - 2 * 12 - 2 * 7 - (tabs.length - 1) * (SMALL + GAP)
  const end = tabs.length - 1
  // Ook als je met de terugknop komt, of Claude het scherm opent
  useFocusEffect(useCallback(() => at.set(at.get() < -0.5 ? index : withSpring(index, spring)), [index]))
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(end, Math.max(0, at.get() < -0.5 ? index : at.get())) * (SMALL + GAP) }] }))
  return (
    <View accessibilityRole="tablist" style={{ flex: 1, height: 60 }}>
      <Animated.View style={[styles.thumb, { width: wide, backgroundColor: tone.main }, slide]} />
      {tabs.map(([id, label, icon], i) => (
        <Tab
          key={id}
          {...{ label, icon, i, index, wide, end }}
          onPress={() => {
            if (id === value) return
            at.set(withSpring(i, spring))
            onChange(id)
          }}
        />
      ))}
    </View>
  )
}

function Tab({ label, icon, i, index, wide, end, onPress }: { label: string; icon: IconName; i: number; index: number; wide: number; end: number; onPress: () => void }) {
  const tone = useTone()
  const name = useSharedValue(0)
  const open = (v: SharedValue<number>) => {
    'worklet'
    return Math.max(0, 1 - Math.abs(Math.min(end, Math.max(0, v.get() < -0.5 ? index : v.get())) - i))
  }
  const place = useAnimatedStyle(() => {
    const p = Math.min(end, Math.max(0, at.get() < -0.5 ? index : at.get()))
    // Alles links van het vlak is smal; voorbij het vlak telt de extra breedte mee
    return { width: SMALL + (wide - SMALL) * open(at), transform: [{ translateX: i * (SMALL + GAP) + (wide - SMALL) * Math.min(1, Math.max(0, i - p)) }] }
  })
  const pull = useAnimatedStyle(() => ({ transform: [{ translateX: (-open(at) * (name.get() + 8)) / 2 }, { scale: 1 - open(at) * 0.16 }] }))
  const light = useAnimatedStyle(() => ({ opacity: open(at) }))
  const dark = useAnimatedStyle(() => ({ opacity: 1 - open(at) }))
  const word = useAnimatedStyle(() => ({ opacity: Math.max(0, open(at) * 2 - 1), transform: [{ translateX: (ICON + 6) / 2 + (1 - open(at)) * 14 }] }))
  return (
    <Animated.View style={[styles.tab, place]}>
      <Tap accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: i === index }} to={0.92} onPress={onPress} style={styles.fill}>
        <Animated.View style={pull}>
          <Animated.View style={dark}>
            <Icon name={icon} size={ICON} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, light]}>
            <Icon name={icon} size={ICON} color={tone.mainInk} />
          </Animated.View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.word, { width: wide }, word]}>
          <View onLayout={(e) => name.set(e.nativeEvent.layout.width)}>
            <Txt weight={550} color={tone.mainInk} numberOfLines={1}>
              {label}
            </Txt>
          </View>
        </Animated.View>
      </Tap>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: BAR_HEIGHT,
    padding: 7,
    borderRadius: BAR_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
  },
  part: { flexBasis: 0, flexShrink: 1, flexDirection: 'row', overflow: 'hidden' },
  thumb: { position: 'absolute', left: 0, top: 0, height: 60, borderRadius: 30 },
  tab: { position: 'absolute', left: 0, top: 0, height: 60, overflow: 'hidden', borderRadius: 30 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  word: { position: 'absolute', alignItems: 'center' },
})
