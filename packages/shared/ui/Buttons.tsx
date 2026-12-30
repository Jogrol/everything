import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { Txt } from './Text'
import { color, radius } from './theme'

interface Base extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>
}

export function Pill({ label, icon, ink = color.white, style, disabled, ...rest }: Base & { label: string; icon?: IconName; ink?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      style={({ pressed }) => [styles.pill, style, pressed && styles.pressed, disabled && { opacity: 0.45 }]}
    >
      {icon && <Icon name={icon} size={22} stroke={2.3} color={ink} />}
      <Txt size={17} weight={600} color={ink} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </Pressable>
  )
}

export function Round({ label, icon, ink = color.ink, style, children, ...rest }: Base & { label: string; icon: IconName; ink?: string; children?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} {...rest} style={({ pressed }) => [styles.round, style, pressed && styles.pressed]}>
      <Icon name={icon} size={26} color={ink} />
      {children}
    </Pressable>
  )
}

/** Klein, rustig: voor wat je zelden nodig hebt. */
export function Quiet({ label, ink = color.ink, size = 16, style, ...rest }: Base & { label: string; ink?: string; size?: number }) {
  return (
    <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [styles.quiet, style, pressed && { opacity: 0.6 }]}>
      <Txt size={size} weight={600} color={ink} style={{ textDecorationLine: 'underline' }}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Regel in een paneel. */
export function Option({ label, sub, icon, ink = color.ink, left, right, ...rest }: Base & { label: string; sub?: string; icon?: IconName; ink?: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [styles.option, pressed && { opacity: 0.6 }]}>
      {left}
      <View style={{ flex: 1 }}>
        <Txt size={17} color={ink}>
          {label}
        </Txt>
        {!!sub && (
          <Txt size={14} color={color.soft}>
            {sub}
          </Txt>
        )}
      </View>
      {right}
      {icon && <Icon name={icon} size={20} stroke={2.2} color={ink} />}
    </Pressable>
  )
}

export function CheckBox({ checked, fill = color.ink, mark = color.ink }: { checked: boolean; fill?: string; mark?: string }) {
  return <View style={[styles.box, checked && { backgroundColor: fill }]}>{checked && <Icon name="vink" size={18} stroke={3.2} color={mark} />}</View>
}

export function StepperRow({ label, value, less, more, onStep }: { label: string; value: string | number; less: boolean; more: boolean; onStep: (by: 1 | -1) => void }) {
  const button = (name: string, icon: IconName, enabled: boolean, by: 1 | -1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      disabled={!enabled}
      onPress={() => onStep(by)}
      style={({ pressed }) => [styles.step, !enabled && { opacity: 0.4 }, pressed && styles.pressed]}
    >
      <Icon name={icon} size={20} stroke={2.4} />
    </Pressable>
  )
  return (
    <View style={styles.stepper}>
      <Txt size={17} style={{ flex: 1 }}>
        {label}
      </Txt>
      {button('Minder', 'min', less, -1)}
      <Txt size={19} weight={700} num accessibilityLiveRegion="polite" style={{ minWidth: 48, textAlign: 'center' }}>
        {value}
      </Txt>
      {button('Meer', 'plus', more, 1)}
    </View>
  )
}

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.96 }] },
  pill: {
    flexGrow: 1,
    flexShrink: 1,
    height: 60,
    paddingHorizontal: 20,
    borderRadius: radius.button,
    backgroundColor: color.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  round: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  quiet: { minHeight: 48, paddingHorizontal: 4, justifyContent: 'center' },
  option: {
    minHeight: 54,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  box: { width: 28, height: 28, borderWidth: 2.5, borderColor: color.ink, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 6,
    paddingLeft: 20,
    borderRadius: 30,
    backgroundColor: color.field,
  },
  step: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
})
