import { Children, Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native'
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { Glyph } from './Glyph'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { shift, settle, spring, Tap, useFollow } from './motion'
import { measure, press as remember } from './Opening'
import { Txt } from './Text'
import { color, radius } from './theme'
import { useTone } from './tone'

interface Base extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>
}

/**
 * De grote knop. `pale` is de tweede keus ernaast. In een rij vult hij de ruimte;
 * staat hij alleen onder andere dingen, geef dan `wide`. Uit een knop met een plus groeit vanzelf het paneel dat hij opent.
 */
export function Pill({ label, icon, pale, wide, fill, ink, style, disabled, onPress, ...rest }: Base & { label: string; icon?: IconName; pale?: boolean; wide?: boolean; fill?: string; ink?: string }) {
  const tone = useTone()
  const text = ink ?? (pale ? tone.ink : tone.mainInk)
  const back = fill ?? (pale ? tone.pale : tone.main)
  const button = useRef<ViewInstance>(null)
  const plus = useRef<ViewInstance>(null)
  const press: typeof onPress = (e) => {
    if (icon !== 'plus') return onPress?.(e)
    measure(button.current, (at) =>
      measure(plus.current, (mark) => {
        if (at && mark) remember({ ...at, radius: radius.button, fill: back, ink: text, label, icon: mark })
        onPress?.(e)
      }),
    )
  }
  return (
    <Tap ref={button} accessibilityRole="button" {...rest} onPress={press} disabled={disabled} style={[styles.pill, wide && styles.wide, { backgroundColor: back }, style, disabled && { opacity: 0.4 }]}>
      {icon && (
        <View ref={plus} collapsable={false}>
          <Glyph name={icon} size={21} color={text} />
        </View>
      )}
      <Txt weight={550} color={text} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </Tap>
  )
}

/** Knop met alleen een tekening, in de zwevende balk of los. Los is hij een cirkel: geef `box` (de maat) en meestal `fill`. */
export function Round({ label, icon, from, ink, size = 25, stroke, box, fill, style, disabled, ...rest }: Base & { label: string; icon: IconName; from?: IconName; ink?: string; size?: number; stroke?: number; box?: number; fill?: string }) {
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      to={0.9}
      {...rest}
      disabled={disabled}
      style={[styles.round, box ? { width: box, height: box, borderRadius: box / 2 } : null, fill ? { backgroundColor: fill } : null, style, disabled && { opacity: 0.4 }]}
    >
      <Glyph name={icon} from={from} size={size} stroke={stroke} color={ink} />
    </Tap>
  )
}

export function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  const tone = useTone()
  return <Round label={label} icon="prul" ink={tone.danger} box={60} fill={tone.dangerPale} onPress={onPress} />
}

/** Klein, rustig: voor wat je zelden nodig hebt. */
export function Quiet({ label, icon, ink, style, ...rest }: Base & { label: string; icon?: IconName; ink?: string }) {
  return (
    <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [styles.quiet, style, pressed && { opacity: 0.6 }]}>
      {icon && <Icon name={icon} size={20} color={ink} />}
      <Txt size={15} weight={550} color={ink}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Voorstel dat je met een tik toevoegt. */
export function Suggestion({ label, fill, ...rest }: Base & { label: string; fill?: string }) {
  const tone = useTone()
  return (
    <Tap accessibilityRole="button" accessibilityLabel={`${label} toevoegen`} {...rest} style={[styles.suggestion, { backgroundColor: fill ?? tone.card }, !fill && { boxShadow: tone.cardShadow }]}>
      <Icon name="plus" size={17} stroke={2} />
      <Txt size={16} weight={550}>
        {label}
      </Txt>
    </Tap>
  )
}

/** Keuze uit een rijtje losse knoppen. `fill` is de kleur van de app, met `ink` erop; `rest` is de vulling op een witte grond. */
export function Chip({ label, on, fill, ink = color.white, rest: calm, ...rest }: Base & { label: string; on: boolean; fill: string; ink?: string; rest?: string }) {
  const tone = useTone()
  const v = useFollow(on ? 1 : 0)
  const chosen = useAnimatedStyle(() => ({ opacity: v.get() }))
  return (
    <Tap accessibilityRole="button" accessibilityState={{ selected: on }} {...rest} style={[styles.chip, { backgroundColor: calm ?? tone.card }, !calm && { boxShadow: `0 0 0 0.5px ${tone.edge}` }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 21, backgroundColor: fill }, chosen]} />
      <Txt size={15} weight={550} color={on ? ink : tone.ink}>
        {label}
      </Txt>
    </Tap>
  )
}

interface SegmentProps<T extends string> {
  /** De sleutel, wat er staat, en eventueel wat een schermlezer zegt. */
  options: readonly (readonly [id: T, label: string, spoken?: string])[]
  value: T
  onChange: (value: T) => void
  tall?: boolean
  /** Zo smal als de tekst. */
  fit?: boolean
  /** Verdeelt de breedte naar de lengte van de woorden, voor vier lange namen naast elkaar. */
  uneven?: boolean
  /** Kiest wat eronder staat, in plaats van een instelling. */
  tabs?: boolean
}

/** Twee tot vier standen naast elkaar. Het vlakje schuift naar wat je kiest. */
export function Segment<T extends string>({ options, value, onChange, tall, fit, uneven, tabs }: SegmentProps<T>) {
  const tone = useTone()
  const [places, setPlaces] = useState<Partial<Record<T, { x: number; width: number }>>>({})
  const place = places[value]
  const height = tall ? 42 : 36
  return (
    <View accessibilityRole={tabs ? 'tablist' : undefined} style={[styles.segment, { backgroundColor: tone.dark ? tone.pale : tone.line }]}>
      {place && <Thumb {...place} style={[styles.thumb, { height, backgroundColor: tone.part, boxShadow: tone.dark ? undefined : PART_SHADOW }]} />}
      {options.map(([id, label, spoken]) => (
        <Pressable
          key={id}
          accessibilityRole={tabs ? 'tab' : 'button'}
          accessibilityLabel={spoken}
          accessibilityState={{ selected: id === value }}
          onPress={() => id !== value && onChange(id)}
          onLayout={({ nativeEvent: { layout } }) => setPlaces((now) => (now[id]?.x === layout.x && now[id]?.width === layout.width ? now : { ...now, [id]: { x: layout.x, width: layout.width } }))}
          hitSlop={{ top: 6, bottom: 6 }}
          style={[styles.part, { height }, !fit && (uneven ? { flexGrow: 1, paddingHorizontal: 4 } : { flex: 1, paddingHorizontal: 4 })]}
        >
          <Txt size={15} weight={550} numberOfLines={1} style={uneven && { letterSpacing: -0.35 }}>
            {label}
          </Txt>
        </Pressable>
      ))}
    </View>
  )
}

function Thumb({ x, width, style }: { x: number; width: number; style: StyleProp<ViewStyle> }) {
  const left = useSharedValue(x)
  const wide = useSharedValue(width)
  useEffect(() => {
    left.set(withSpring(x, settle))
    wide.set(withSpring(width, settle))
  }, [x, width, left, wide])
  const slide = useAnimatedStyle(() => ({ width: wide.get(), transform: [{ translateX: left.get() }] }))
  return <Animated.View pointerEvents="none" style={[style, slide]} />
}

/** Witte kaart met regels, gescheiden door een haarlijn. Met `flow` schuiven de regels als er een bij komt of weggaat. */
export function Group({ children, flow, style }: { children: ReactNode; flow?: boolean; style?: StyleProp<ViewStyle> }) {
  const tone = useTone()
  const rows = Children.toArray(children)
  if (flow) {
    return (
      <Animated.View layout={shift} style={[styles.group, { backgroundColor: tone.card, boxShadow: tone.cardShadow }, style]}>
        {rows.map((row, i) => (
          <Animated.View key={(row as { key?: string }).key ?? i} layout={shift} style={i > 0 && { borderTopWidth: 1, borderTopColor: tone.line }}>
            {row}
          </Animated.View>
        ))}
      </Animated.View>
    )
  }
  return (
    <View style={[styles.group, { backgroundColor: tone.card, boxShadow: tone.cardShadow }, style]}>
      {rows.map((row, i) => (
        <Fragment key={(row as { key?: string }).key ?? i}>
          {i > 0 && <View style={[styles.hair, { backgroundColor: tone.line }]} />}
          {row}
        </Fragment>
      ))}
    </View>
  )
}

interface OptionProps extends Base {
  label: string
  sub?: string
  /** Achteraan, in de kleur van de tekst. */
  icon?: IconName
  ink?: string
  /** Een plaatje, tekening of vakje ervoor. */
  left?: ReactNode
  /** Een woord of een vakje erachter. */
  right?: ReactNode
  height?: number
  /** Kort lange namen af tot dit aantal regels. */
  lines?: number
}

/** Regel in een kaart. */
export function Option({ label, sub, icon, ink, left, right, height = 58, lines, style, ...rest }: OptionProps) {
  const tone = useTone()
  return (
    <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [styles.option, { minHeight: height }, style, pressed && { backgroundColor: tone.pressed }]}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight={550} color={ink} numberOfLines={lines}>
          {label}
        </Txt>
        {!!sub && (
          <Txt size={14} color={tone.faint} numberOfLines={lines}>
            {sub}
          </Txt>
        )}
      </View>
      {typeof right === 'string' ? (
        !!right && (
            <Txt size={16} color={tone.faint}>
              {right}
            </Txt>
          )
      ) : (
        right
      )}
      {icon && <Icon name={icon} size={21} color={ink} />}
    </Pressable>
  )
}

/** Iets aan of uit, als regel in een kaart. Werkt meteen. */
export function Switch({ label, sub, icon, on, onPress }: { label: string; sub?: string; icon?: IconName; on: boolean; onPress: () => void }) {
  const tone = useTone()
  const v = useFollow(on ? 1 : 0)
  const { main } = tone
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(v.get(), [0, 1], [color.off, main]) }))
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: v.get() * 20 }] }))
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} style={styles.switch}>
      {icon && <Icon name={icon} />}
      <View style={{ flex: 1 }}>
        <Txt weight={550}>{label}</Txt>
        {!!sub && (
          <Txt size={15} color={tone.faint} style={{ marginTop: 2 }}>
            {sub}
          </Txt>
        )}
      </View>
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, tone.dark && on && { backgroundColor: tone.mainInk }, knob]} />
      </Animated.View>
    </Pressable>
  )
}

/**
 * Rond vakje: leeg is een lijn, vol krijgt de kleur van de app.
 * Met `share` (0 tot 1) vult de rand zich met wat er al klaar is.
 */
export function Check({ on, fill, mark = color.ink, edge = color.off, size = 28, share }: { on: boolean; fill: string; mark?: string; edge?: string; size?: number; share?: number }) {
  const r = size / 2 - 1.3
  const round = 2 * Math.PI * r
  const v = useFollow(on ? 1 : 0, 'spring')
  const full = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 2), transform: [{ scale: 0.5 + v.get() * 0.5 }] }))
  return (
    <View style={[styles.check, { width: size, height: size, borderRadius: size / 2, borderWidth: LINE, borderColor: on ? fill : edge }]}>
      {!on && !!share && (
        <Svg width={size} height={size} fill="none" style={{ position: 'absolute', left: -LINE, top: -LINE }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={fill} strokeWidth={2.6} strokeLinecap="round" strokeDasharray={[share * round, round]} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        </Svg>
      )}
      <Animated.View style={[styles.full, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill }, full]}>
        <Icon name="vink" size={size * 0.64} stroke={2.2} color={mark} />
      </Animated.View>
    </View>
  )
}

export function Step({ label, icon, ...rest }: Base & { label: string; icon: 'min' | 'plus' }) {
  const tone = useTone()
  return (
    <Tap accessibilityRole="button" accessibilityLabel={label} to={0.9} {...rest} style={[styles.step, { backgroundColor: tone.card, boxShadow: tone.cardShadow }, rest.disabled && { opacity: 0.4 }]}>
      <Icon name={icon} size={21} stroke={2} />
    </Tap>
  )
}

export function StepperRow({ label, value, less, more, onStep }: { label: string; value: string | number; less: boolean; more: boolean; onStep: (by: 1 | -1) => void }) {
  return (
    <View style={styles.stepper}>
      <Txt weight={550} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Step label="Minder" icon="min" disabled={!less} onPress={() => onStep(-1)} />
      <Txt size={typeof value === 'number' ? 21 : 19} weight={550} accessibilityLiveRegion="polite" style={{ minWidth: typeof value === 'number' ? 44 : 74, textAlign: 'center' }}>
        {value}
      </Txt>
      <Step label="Meer" icon="plus" disabled={!more} onPress={() => onStep(1)} />
    </View>
  )
}

const LINE = 1.75
const PART_SHADOW = '0 0 0 0.5px #17191B12, 0 3px 8px -3px #17191B2E'

const styles = StyleSheet.create({
  pill: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    height: 60,
    paddingHorizontal: 16,
    borderRadius: radius.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  wide: { flexGrow: 0, flexShrink: 0, flexBasis: 60 },
  round: { width: 62, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  quiet: { minHeight: 48, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 7 },
  suggestion: { height: 44, paddingLeft: 12, paddingRight: 16, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: { height: 42, paddingHorizontal: 16, borderRadius: 21, justifyContent: 'center' },
  segment: { flexDirection: 'row', gap: 4, padding: 5, borderRadius: radius.field },
  thumb: { position: 'absolute', left: 0, top: 5, borderRadius: radius.field - 5 },
  part: { paddingHorizontal: 13, borderRadius: radius.field - 5, alignItems: 'center', justifyContent: 'center' },
  group: { borderRadius: radius.group, overflow: 'hidden' },
  hair: { height: 1 },
  option: { paddingVertical: 7, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  switch: { minHeight: 88, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  track: { width: 52, height: 32, borderRadius: 16 },
  knob: { position: 'absolute', top: 3, left: 3, width: 26, height: 26, borderRadius: 13, backgroundColor: color.white, boxShadow: '0 1px 4px #17191B40' },
  check: { alignItems: 'center', justifyContent: 'center' },
  full: { position: 'absolute', left: -LINE, top: -LINE, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
})
