import { Children, Fragment, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { Txt } from './Text'
import { color, radius } from './theme'
import { useTone } from './tone'

interface Base extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>
}

/**
 * De grote knop. `pale` is de tweede keus ernaast. In een rij vult hij de ruimte;
 * staat hij alleen onder andere dingen, geef dan `wide`.
 */
export function Pill({ label, icon, pale, wide, fill, ink, style, disabled, ...rest }: Base & { label: string; icon?: IconName; pale?: boolean; wide?: boolean; fill?: string; ink?: string }) {
  const tone = useTone()
  const text = ink ?? (pale ? tone.ink : tone.mainInk)
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      style={({ pressed }) => [styles.pill, wide && styles.wide, { backgroundColor: fill ?? (pale ? tone.pale : tone.main) }, style, pressed && styles.pressed, disabled && { opacity: 0.4 }]}
    >
      {icon && <Icon name={icon} size={21} color={text} />}
      <Txt weight={550} color={text} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Knop met alleen een tekening, in de zwevende balk of los. Los is hij een cirkel: geef `box` (de maat) en meestal `fill`. */
export function Round({ label, icon, ink, size = 25, stroke, box, fill, style, disabled, ...rest }: Base & { label: string; icon: IconName; ink?: string; size?: number; stroke?: number; box?: number; fill?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...rest}
      disabled={disabled}
      style={({ pressed }) => [styles.round, box ? { width: box, height: box, borderRadius: box / 2 } : null, fill ? { backgroundColor: fill } : null, style, pressed && styles.pressed, disabled && { opacity: 0.4 }]}
    >
      <Icon name={icon} size={size} stroke={stroke} color={ink} />
    </Pressable>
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} toevoegen`}
      {...rest}
      style={({ pressed }) => [styles.suggestion, { backgroundColor: fill ?? tone.card }, !fill && { boxShadow: tone.cardShadow }, pressed && styles.pressed]}
    >
      <Icon name="plus" size={17} stroke={2} />
      <Txt size={16} weight={550}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Keuze uit een rijtje losse knoppen. `fill` is de kleur van de app, met `ink` erop; `rest` is de vulling op een witte grond. */
export function Chip({ label, on, fill, ink = color.white, rest: calm, ...rest }: Base & { label: string; on: boolean; fill: string; ink?: string; rest?: string }) {
  const tone = useTone()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      {...rest}
      style={[styles.chip, { backgroundColor: on ? fill : (calm ?? tone.card) }, !on && !calm && { boxShadow: `0 0 0 0.5px ${tone.edge}` }]}
    >
      <Txt size={15} weight={550} color={on ? ink : tone.ink}>
        {label}
      </Txt>
    </Pressable>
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

/** Twee tot vier standen naast elkaar. */
export function Segment<T extends string>({ options, value, onChange, tall, fit, uneven, tabs }: SegmentProps<T>) {
  const tone = useTone()
  return (
    <View accessibilityRole={tabs ? 'tablist' : undefined} style={[styles.segment, { backgroundColor: tone.dark ? tone.pale : tone.line }]}>
      {options.map(([id, label, spoken]) => (
        <Pressable
          key={id}
          accessibilityRole={tabs ? 'tab' : 'button'}
          accessibilityLabel={spoken}
          accessibilityState={{ selected: id === value }}
          onPress={() => id !== value && onChange(id)}
          hitSlop={{ top: 6, bottom: 6 }}
          style={[styles.part, { height: tall ? 42 : 36 }, !fit && (uneven ? { flexGrow: 1, paddingHorizontal: 4 } : { flex: 1, paddingHorizontal: 4 }), id === value && { backgroundColor: tone.part, boxShadow: tone.dark ? undefined : PART_SHADOW }]}
        >
          <Txt size={15} weight={550} numberOfLines={1} style={uneven && { letterSpacing: -0.35 }}>
            {label}
          </Txt>
        </Pressable>
      ))}
    </View>
  )
}

/** Witte kaart met regels, gescheiden door een haarlijn. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const tone = useTone()
  const rows = Children.toArray(children)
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
      <View style={[styles.track, { backgroundColor: on ? tone.main : color.off }]}>
        <View style={[styles.knob, { left: on ? 23 : 3 }, tone.dark && on && { backgroundColor: tone.mainInk }]} />
      </View>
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
  return (
    <View style={[styles.check, { width: size, height: size, borderRadius: size / 2 }, on ? { backgroundColor: fill } : { borderWidth: LINE, borderColor: edge }]}>
      {on && <Icon name="vink" size={size * 0.64} stroke={2.2} color={mark} />}
      {!on && !!share && (
        <Svg width={size} height={size} fill="none" style={{ position: 'absolute', left: -LINE, top: -LINE }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={fill} strokeWidth={2.6} strokeLinecap="round" strokeDasharray={[share * round, round]} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        </Svg>
      )}
    </View>
  )
}

export function Step({ label, icon, ...rest }: Base & { label: string; icon: 'min' | 'plus' }) {
  const tone = useTone()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...rest}
      style={({ pressed }) => [styles.step, { backgroundColor: tone.card, boxShadow: tone.cardShadow }, rest.disabled && { opacity: 0.4 }, pressed && styles.pressed]}
    >
      <Icon name={icon} size={21} stroke={2} />
    </Pressable>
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
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.85 },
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
  part: { paddingHorizontal: 13, borderRadius: radius.field - 5, alignItems: 'center', justifyContent: 'center' },
  group: { borderRadius: radius.group, overflow: 'hidden' },
  hair: { height: 1 },
  option: { paddingVertical: 7, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  switch: { minHeight: 88, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  track: { width: 52, height: 32, borderRadius: 16 },
  knob: { position: 'absolute', top: 3, width: 26, height: 26, borderRadius: 13, backgroundColor: color.white, boxShadow: '0 1px 4px #17191B40' },
  check: { alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
})
