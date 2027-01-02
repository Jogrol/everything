import { useFocusEffect, useNavigation } from 'expo-router'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { BackHandler, StyleSheet, View, type FlatListProps, type ScrollViewProps, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { interpolateColor, makeMutable, useAnimatedProps, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming, type AnimatedRef, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { createStore } from '../lib/store'
import { ease, color } from './theme'
import { useFrame } from './useFrame'

/**
 * Groeiende overgangen: wat je aantikt wordt het scherm dat opent, en wat op allebei staat reist mee.
 *
 * Op de kaart `useOrigin`, met `part` op wat meereist. In het scherm `useOpening`, `opening` op `<Screen>`, en daarbinnen
 * `Shared` om wat meereist, `Arrive` om wat erbij komt en `PullScroll` of `PullList` in plaats van een gewone lijst.
 */

/** Openen mag een klein beetje leven, dichtklappen gaat recht op zijn doel af. */
export const grow = { duration: 440, dampingRatio: 0.9 }
export const fold = { duration: 330, easing: ease }

interface Rect {
  x: number
  y: number
  width: number
  height: number
}
interface Look {
  /** De lettergrootte, voor een titel of getal. */
  size?: number
  /** De hoeken van een foto. */
  radius?: number
}
interface Origin extends Rect {
  radius: number
  /** De kleur van de kaart, als die anders is dan de grond van het scherm. */
  color?: string
  /** De zwevende balk zelf: het scherm neemt hem in één keer over, zonder overvloeien. */
  solid?: boolean
  parts: Record<string, Rect & Look>
}

export function measure(view: ViewInstance | null | undefined, done: (at: Rect | null) => void) {
  if (!view) return done(null)
  view.measureInWindow((x, y, width, height) => done(width > 0 && height > 0 ? { x, y, width, height } : null))
}

/** De kaart die net is aangetikt; het scherm dat daarna opent neemt hem over. */
let tapped: (Origin & { at: number }) | null = null

interface PartRef {
  view: ViewInstance | null
  look: Look
  ref: (view: ViewInstance | null) => void
}

/** Op een kaart die openklapt: geef `ref` aan de kaart, `part('titel')` als ref aan wat meereist, en open het scherm met `from`. */
export function useOrigin(radius: number, { color, solid }: { color?: string; solid?: boolean } = {}) {
  const ref = useRef<ViewInstance>(null)
  const parts = useRef(new Map<string, PartRef>())
  /** Voor een `View` met `collapsable={false}` om de titel, foto of het getal heen. */
  const part = (name: string, look: Look = {}) => {
    const known = parts.current.get(name)
    if (known) {
      known.look = look
      return known.ref
    }
    const now: PartRef = { view: null, look, ref: (view) => void (now.view = view) }
    parts.current.set(name, now)
    return now.ref
  }
  const from = (open: () => void) =>
    measure(ref.current, (card) => {
      if (!card) return open()
      const next = { ...card, radius, color, solid, parts: { kaart: { ...card, radius } } as Origin['parts'], at: Date.now() }
      let wait = parts.current.size
      const go = () => {
        tapped = next
        open()
      }
      if (!wait) return go()
      parts.current.forEach(({ view, look }, name) =>
        measure(view, (at) => {
          if (at) next.parts[name] = { ...at, ...look }
          if (!--wait) go()
        }),
      )
    })
  return { ref, part, from }
}

/** De plusknop die net is ingedrukt; het paneel dat daarna opent groeit eruit. */
interface Pressed extends Rect {
  radius: number
  fill: string
  ink: string
  label: string
  icon: Rect
}
let pressed: (Pressed & { at: number }) | null = null
export const press = (button: Pressed) => void (pressed = { ...button, at: Date.now() })
export function takePressed(): Pressed | null {
  const button = pressed && Date.now() - pressed.at < 600 ? pressed : null
  pressed = null
  return button
}

/** Het scherm dat vooraan staat en hoe ver dat open is. Alles eronder wijkt zover terug. */
const lead = makeMutable(0)
const behind = makeMutable(0)
/** Hoe ver de inhoud van het voorste scherm nog opzij staat; de tabs onderin zetten hem. */
export const side = makeMutable(0)
/** Hoe ver een scherm over de zwevende balk heen ligt. */
export const overBar = makeMutable(0)
let ids = 0

/** Hoeveel panelen er open staan. Zolang er een open is, sluit de terugknop dat en niet het scherm. */
export const openSheets = createStore(0)

/** Pas aan te tikken als het er staat: een snelle tweede tik valt anders op een knop die je nog niet ziet. */
export function useReady(v: SharedValue<number>) {
  const [ready, setReady] = useState(() => v.get() > 0.9)
  useAnimatedReaction(
    () => v.get() > 0.9,
    (now, was) => {
      if (now && !was) scheduleOnRN(setReady, true)
    },
  )
  return ready
}

/** Voor de inhoud van elk scherm: wijkt terug als er een scherm uit opengroeit, en schuift mee met de tabs. */
export function useBehind(opening?: Openings) {
  const [id] = useState(() => ++ids)
  const v = opening?.v
  useFocusEffect(
    useCallback(() => {
      lead.set(id)
      behind.set(v ? v.get() : 0)
    }, [id, v]),
  )
  useAnimatedReaction(
    () => (v ? v.get() : -1),
    (t) => {
      if (t >= 0 && lead.get() === id) behind.set(t)
    },
  )
  return useAnimatedStyle(() => {
    const first = lead.get() === id
    return { transform: [{ translateX: first ? side.get() : 0 }, { scale: first ? 1 : 1 - 0.06 * Math.min(1, behind.get()) }] }
  })
}

interface Openings {
  v: SharedValue<number>
  origin: Origin | null
  /** Hoe ver er gescrold is. Wat meereist telt dat mee. */
  scrolled: SharedValue<number>
  held: SharedValue<boolean>
  /** De kaart hoort niet meer bij wat er staat: niets reist terug, het scherm zakt gewoon weg. */
  lost: SharedValue<boolean>
  scroller: ReturnType<typeof Gesture.Native>
  close: () => void
}
const Context = createContext<(Openings & { root: RefObject<ViewInstance | null> }) | null>(null)

/**
 * In een scherm met `screens.opens`: geeft `close` voor de terugknop, en `opening` voor `<Screen>`. De terugknop van de
 * telefoon en omlaag vegen lopen vanzelf mee. Kwam je niet van een kaart, zoals wanneer Claude iets opent, dan komt het
 * scherm van onderen op. Met `over` verdwijnt ook de zwevende balk eronder. Kun je in het scherm verder bladeren, geef dan
 * `same` mee: staat er iets anders dan op de kaart, dan krimpt het daar niet in terug.
 */
export function useOpening(leave: () => void, { over = false, same = true }: { over?: boolean; same?: boolean } = {}) {
  const [origin, setOrigin] = useState(() => (tapped && Date.now() - tapped.at < 1500 ? tapped : null))
  const v = useSharedValue(0)
  const scrolled = useSharedValue(0)
  const held = useSharedValue(false)
  const lost = useSharedValue(!same)
  useEffect(() => lost.set(!same), [lost, same])
  const scroller = useMemo(() => Gesture.Native(), [])
  const going = useRef(false)
  /** Dichtgeklapt terwijl er een ander scherm overheen kwam. Teruggaan zou dat andere scherm sluiten, dus dat wacht. */
  const late = useRef(false)
  const navigation = useNavigation()
  const last = useRef(leave)
  last.current = leave
  const solid = !!origin?.solid
  useEffect(() => {
    tapped = null
    v.set(withSpring(1, grow))
  }, [v, origin])
  const close = useCallback(() => {
    if (going.current) return
    going.current = true
    const gone = () => (navigation.isFocused() ? last.current() : void (late.current = true))
    v.set(withTiming(0, fold, () => scheduleOnRN(gone)))
  }, [v, navigation])
  useFocusEffect(
    useCallback(() => {
      if (late.current) return last.current()
      // Stond al open onder een ander scherm, en wordt nu opnieuw aangetikt: dan groeit het ook opnieuw
      if (tapped && Date.now() - tapped.at < 1500) {
        v.set(0)
        setOrigin(tapped)
      }
      // Terug van een scherm dat hier overheen lag
      if (over && v.get() > 0.5) overBar.set(1)
      const back = BackHandler.addEventListener('hardwareBackPress', () => !openSheets.get() && (close(), true))
      return () => back.remove()
    }, [close, over, v]),
  )
  useAnimatedReaction(
    () => (!over ? 0 : solid ? (v.get() > 0.002 ? 1 : 0) : Math.min(1, v.get() * 4)),
    (now, was) => {
      if (over && now !== was) overBar.set(now)
    },
  )
  const opening: Openings = useMemo(() => ({ v, origin, scrolled, held, lost, scroller, close }), [v, origin, scrolled, held, lost, scroller, close])
  return { close, opening }
}

const veil = [StyleSheet.absoluteFill, { backgroundColor: color.veil }]

/** Het hele scherm, als venster dat uit de kaart groeit. De inhoud houdt zijn maat. `Screen` zet het neer. */
export function Opening({ opening, ground, children }: { opening: Openings; ground: string; children: ReactNode }) {
  const { v, origin, scrolled, held, lost, scroller, close } = opening
  const ready = useReady(v)
  const { width, height } = useFrame()
  const root = useRef<ViewInstance>(null)
  const atTop = useSharedValue(false)
  const start = useSharedValue({ y: 0, v: 1 })
  const card = origin?.color ?? ground

  const pull = Gesture.Pan()
    .activeOffsetY(12)
    .failOffsetX([-20, 20])
    .simultaneousWithExternalGesture(scroller)
    .onBegin(() => atTop.set(scrolled.get() <= 0.5))
    .onUpdate((e) => {
      if (!held.get()) {
        if (!atTop.get() || e.translationY <= 0) return
        held.set(true)
        start.set({ y: e.translationY, v: Math.min(1, v.get()) })
      }
      v.set(Math.max(0.04, start.get().v - Math.max(0, e.translationY - start.get().y) / (height * 0.75)))
    })
    .onFinalize((e) => {
      if (!held.get()) return
      held.set(false)
      if (v.get() < 0.78 || (v.get() < 0.97 && e.velocityY > 350)) scheduleOnRN(close)
      else v.set(withSpring(1, grow))
    })

  const frame = useAnimatedStyle(() => {
    const t = v.get()
    const edge = Math.max(0, Math.min(1, (1 - t) * 12))
    if (!origin || lost.get()) return { width, height, opacity: Math.min(1, t * 2.5), borderRadius: 30 * edge, backgroundColor: ground, transform: [{ translateX: 0 }, { translateY: Math.max(0, 1 - t) * 150 }] }
    return {
      width: origin.width + (width - origin.width) * t,
      height: origin.height + (height - origin.height) * t,
      borderRadius: (origin.radius + (30 - origin.radius) * Math.min(1, t * 2)) * edge,
      backgroundColor: interpolateColor(t, [0, 0.45], [card, ground]),
      // De kaart eronder is dezelfde, dus de wissel valt weg in de eerste beeldjes
      opacity: origin.solid ? (t > 0.002 ? 1 : 0) : Math.min(1, t * 12),
      transform: [{ translateX: origin.x * (1 - t) }, { translateY: origin.y * (1 - t) }],
    }
  })
  // Het venster schuift, de inhoud blijft staan waar hij op het scherm hoort
  const still = useAnimatedStyle(() => {
    const away = origin && !lost.get() ? 1 - v.get() : 0
    return { transform: [{ translateX: -(origin?.x ?? 0) * away }, { translateY: -(origin?.y ?? 0) * away }] }
  })
  const dim = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get()) }))
  const context = useMemo(() => ({ ...opening, root }), [opening])
  return (
    <Context value={context}>
      <Animated.View pointerEvents="none" style={[veil, dim]} />
      <GestureDetector gesture={pull}>
        <Animated.View style={[styles.frame, frame]}>
          <Animated.View ref={root} collapsable={false} pointerEvents={ready ? 'auto' : 'none'} style={[{ width, height }, still]}>
            {children}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </Context>
  )
}

interface SharedProps extends Look {
  /** Dezelfde naam als `part` op de kaart. De kaart zelf heet altijd `kaart`. */
  name: string
  /** Voor een foto die hier een andere vorm heeft: knipt in plaats van te vervormen. `style` geeft hem dan zijn maat. */
  crop?: boolean
  /** Ronding onderaan, als die anders is dan `radius`. */
  bottom?: number
  /** Voor een lijn of grafiek die hier een andere verhouding heeft: rekt mee in de breedte en de hoogte. */
  stretch?: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/** Iets dat ook op de kaart staat: het reist van daar hierheen en blijft heel. Stond het er niet, dan komt het erbij zoals `Arrive`. */
export function Shared({ name, crop, stretch, size, radius = 0, bottom = radius, style, children }: SharedProps) {
  const now = useContext(Context)
  const part = now?.origin?.parts[name]
  if (!now || !part)
    return (
      <Arrive style={[style, crop && { borderRadius: radius, borderBottomLeftRadius: bottom, borderBottomRightRadius: bottom, overflow: 'hidden' }]}>
        {crop ? <View style={StyleSheet.absoluteFill}>{children}</View> : children}
      </Arrive>
    )
  return <Travel {...{ now, part, crop, stretch, size, radius, bottom, style }}>{children}</Travel>
}

function Travel({ now, part, crop, stretch, size, radius, bottom, style, children }: Omit<SharedProps, 'name' | 'radius' | 'bottom'> & { radius: number; bottom: number; now: NonNullable<React.ContextType<typeof Context>>; part: Rect & Look }) {
  const { v, scrolled, lost, root } = now
  const ref = useRef<ViewInstance>(null)
  const place = useSharedValue<Rect | null>(null)
  const look = () => {
    // Wat na het openen nog verschuift telt pas mee als het weer bovenaan staat
    const down = Math.max(0, scrolled.get())
    if (!root.current || (down > 0.5 && place.get())) return
    ref.current?.measureLayout(root.current, (x, y, width, height) => width > 0 && place.set({ x, y: y + down, width, height }), () => {})
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- alleen de eerste keer, daarna meldt onLayout het
  useLayoutEffect(look, [])
  const outer = useAnimatedStyle(() => {
    const to = place.get()
    const t = lost.get() ? 1 : v.get()
    const place0 = [{ translateX: 0 }, { translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }]
    if (!to) return crop ? { opacity: 0, width: part.width, height: part.height, borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, transform: place0 } : { opacity: 0, transform: place0 }
    const x = (part.x - to.x) * (1 - t)
    const y = (part.y - (to.y - scrolled.get())) * (1 - t)
    if (crop) {
      const top = Math.max(0, (part.radius ?? 0) * (1 - t) + radius * t)
      const low = Math.max(0, (part.radius ?? 0) * (1 - t) + bottom * t)
      return {
        opacity: 1,
        width: part.width + (to.width - part.width) * t,
        height: part.height + (to.height - part.height) * t,
        borderTopLeftRadius: top,
        borderTopRightRadius: top,
        borderBottomLeftRadius: low,
        borderBottomRightRadius: low,
        transform: [{ translateX: x }, { translateY: y }, { scaleX: 1 }, { scaleY: 1 }],
      }
    }
    const small = part.size && size ? part.size / size : part.width / to.width
    const tall = stretch ? part.height / to.height : small
    return { opacity: 1, transform: [{ translateX: x }, { translateY: y }, { scaleX: small + (1 - small) * t }, { scaleY: tall + (1 - tall) * t }] }
  })
  const inner = useAnimatedStyle(() => {
    const to = place.get()
    if (!to) return { width: part.width, height: part.height, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] }
    const t = lost.get() ? 1 : v.get()
    const w = part.width + (to.width - part.width) * t
    const h = part.height + (to.height - part.height) * t
    return { width: to.width, height: to.height, transform: [{ translateX: (w - to.width) / 2 }, { translateY: (h - to.height) / 2 }, { scale: Math.max(w / to.width, h / to.height) }] }
  })
  return (
    <View ref={ref} collapsable={false} onLayout={look} style={style}>
      {crop ? (
        <Animated.View style={[styles.crop, outer]}>
          <Animated.View style={inner}>{children}</Animated.View>
        </Animated.View>
      ) : (
        <Animated.View style={[{ transformOrigin: 'top left' }, outer]}>{children}</Animated.View>
      )}
    </View>
  )
}

/** Alles wat niet op de kaart stond: komt erbij als het scherm er bijna is, `n` bepaalt de volgorde. Gaat bij het sluiten als eerste. */
export function Arrive({ n = 0, rise = 22, style, children, pointerEvents }: { n?: number; rise?: number; style?: StyleProp<ViewStyle>; children?: ReactNode; pointerEvents?: 'none' | 'box-none' }) {
  const now = useContext(Context)
  const v = now?.origin ? now.v : null
  const lost = now?.lost
  const from = 0.56 + Math.min(n, 5) * 0.03
  const come = useAnimatedStyle(() => {
    const t = v && !lost?.get() ? Math.max(0, Math.min(1, (v.get() - from) / 0.28)) : 1
    return { opacity: t, transform: [{ translateY: (1 - t) * rise }] }
  })
  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, come]}>
      {children}
    </Animated.View>
  )
}

/** Hoe ver het scherm open is, voor een onderdeel dat op zijn eigen manier meedoet. Zonder kaart staat het er meteen. */
export function useOpen() {
  const now = useContext(Context)
  const v = now?.v
  const lost = now?.lost
  const open = useDerivedValue(() => (!v || lost?.get() ? 1 : v.get()))
  return now?.origin ? open : null
}

function usePull() {
  const now = useContext(Context)
  const scrolled = now?.scrolled
  const held = now?.held
  const onScroll = useAnimatedScrollHandler((e) => {
    scrolled?.set(e.contentOffset.y)
  })
  // Zolang je het scherm vasthoudt, scrolt de lijst niet ook nog mee
  const animatedProps = useAnimatedProps(() => ({ scrollEnabled: !held?.get() }))
  return now && { scroller: now.scroller, props: { onScroll, animatedProps, scrollEventThrottle: 16, overScrollMode: 'never' as const, bounces: false } }
}

/** `ScrollView` in een scherm dat openklapt: sta je bovenaan, dan veeg je het scherm omlaag dicht. */
export function PullScroll(props: Omit<ScrollViewProps, 'onScroll'> & { ref?: AnimatedRef<Animated.ScrollView> }) {
  const pull = usePull()
  if (!pull) return <Animated.ScrollView {...props} />
  return (
    <GestureDetector gesture={pull.scroller}>
      <Animated.ScrollView {...props} {...pull.props} />
    </GestureDetector>
  )
}

/** `FlatList` in een scherm dat openklapt. */
export function PullList<T>(props: Omit<FlatListProps<T>, 'onScroll' | 'CellRendererComponent'>) {
  const pull = usePull()
  if (!pull) return <Animated.FlatList {...props} />
  return (
    <GestureDetector gesture={pull.scroller}>
      <Animated.FlatList {...props} {...pull.props} />
    </GestureDetector>
  )
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  crop: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
})
