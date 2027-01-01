import { Children, Fragment, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { Txt } from './Text'
import { color, radius, shadow } from './theme'

interface Base extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>
}

/** De grote knop. `pale` is de tweede keus ernaast. */
export function Pill({ label, icon, pale, fill = pale ? color.pale : color.ink, style, disabled, ...rest }: Base & { label: string; icon?: IconName; pale?: boolean; fill?: string }) {
  const ink = pale ? color.ink : color.white
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      style={({ pressed }) => [styles.pill, { backgroundColor: fill }, style, pressed && styles.pressed, disabled && { opacity: 0.4 }]}
    >
      {icon && <Icon name={icon} size={21} color={ink} />}
      <Txt weight={550} color={ink} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Knop met alleen een tekening, in de zwevende balk of ergens los. */
export function Round({ label, icon, ink = color.ink, size = 25, style, ...rest }: Base & { label: string; icon: IconName; ink?: string; size?: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} {...rest} style={({ pressed }) => [styles.round, style, pressed && styles.pressed]}>
      <Icon name={icon} size={size} color={ink} />
    </Pressable>
  )
}

export function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  return <Round label={label} icon="prul" ink={color.danger} style={{ width: 60, backgroundColor: color.dangerPale }} onPress={onPress} />
}

/** Klein, rustig: voor wat je zelden nodig hebt. */
export function Quiet({ label, icon, ink = color.ink, style, ...rest }: Base & { label: string; icon?: IconName; ink?: string }) {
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
export function Suggestion({ label, fill = color.white, ...rest }: Base & { label: string; fill?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} toevoegen`}
      {...rest}
      style={({ pressed }) => [styles.suggestion, { backgroundColor: fill }, fill === color.white && { boxShadow: shadow.card }, pressed && styles.pressed]}
    >
      <Icon name="plus" size={17} stroke={2} />
      <Txt size={16} weight={550}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Keuze uit een rijtje losse knoppen. */
export function Chip({ label, on, fill = color.ink, rest: calm = color.white, ...rest }: Base & { label: string; on: boolean; fill?: string; rest?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      {...rest}
      style={[styles.chip, { backgroundColor: on ? fill : calm }, !on && calm === color.white && { boxShadow: `0 0 0 0.5px ${color.edge}` }]}
    >
      <Txt size={15} weight={550} color={on ? color.white : color.ink}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Twee of drie standen naast elkaar. */
export function Segment<T extends string>({ options, value, onChange, tall, fit }: { options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void; tall?: boolean; fit?: boolean }) {
  return (
    <View style={styles.segment}>
      {options.map(([id, label]) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityState={{ selected: id === value }}
          onPress={() => onChange(id)}
          hitSlop={{ top: 6, bottom: 6 }}
          style={[styles.part, { height: tall ? 42 : 36 }, !fit && { flex: 1, paddingHorizontal: 4 }, id === value && styles.partOn]}
        >
          <Txt size={15} weight={550} numberOfLines={1}>
            {label}
          </Txt>
        </Pressable>
      ))}
    </View>
  )
}

/** Witte kaart met regels, gescheiden door een haarlijn. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const rows = Children.toArray(children)
  return (
    <View style={[styles.group, style]}>
      {rows.map((row, i) => (
        <Fragment key={(row as { key?: string }).key ?? i}>
          {i > 0 && <View style={styles.hair} />}
          {row}
        </Fragment>
      ))}
    </View>
  )
}

/** Regel in een kaart. */
export function Option({ label, sub, icon, ink = color.ink, left, right, height = 58, ...rest }: Base & { label: string; sub?: string; icon?: IconName; ink?: string; left?: ReactNode; right?: string | null; height?: number }) {
  return (
    <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [styles.option, { minHeight: height }, pressed && { backgroundColor: color.paper }]}>
      {left}
      <View style={{ flex: 1 }}>
        <Txt weight={550} color={ink}>
          {label}
        </Txt>
        {!!sub && (
          <Txt size={14} color={color.faint}>
            {sub}
          </Txt>
        )}
      </View>
      {!!right && (
        <Txt size={16} color={color.faint}>
          {right}
        </Txt>
      )}
      {icon && <Icon name={icon} size={21} color={ink} />}
    </Pressable>
  )
}

/** Rond vakje. Leeg is een lijn (`edge`) of een lichte vlek, vol krijgt de kleur van de app. */
export function Check({ on, fill, mark = color.ink, edge }: { on: boolean; fill: string; mark?: string; edge?: string }) {
  return (
    <View style={[styles.check, on ? { backgroundColor: fill } : edge ? { borderWidth: 1.75, borderColor: edge } : { backgroundColor: '#ECEEED' }]}>
      {on && <Icon name="vink" size={18} stroke={2.2} color={mark} />}
    </View>
  )
}

export function Step({ label, icon, ...rest }: Base & { label: string; icon: 'min' | 'plus' }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...rest}
      style={({ pressed }) => [styles.step, rest.disabled && { opacity: 0.4 }, pressed && styles.pressed]}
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
  round: { width: 62, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  quiet: { minHeight: 48, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 7 },
  suggestion: { height: 44, paddingLeft: 12, paddingRight: 16, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: { height: 42, paddingHorizontal: 16, borderRadius: 21, justifyContent: 'center' },
  segment: { flexDirection: 'row', gap: 4, padding: 5, borderRadius: 18, backgroundColor: color.line },
  part: { paddingHorizontal: 13, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  partOn: { backgroundColor: color.white, boxShadow: '0 0 0 0.5px #17191B12, 0 3px 8px -3px #17191B2E' },
  group: { borderRadius: radius.group, overflow: 'hidden', backgroundColor: color.white, boxShadow: shadow.card },
  hair: { height: 1, backgroundColor: color.line },
  option: { paddingVertical: 7, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white, boxShadow: shadow.card },
})
