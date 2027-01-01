import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { Txt } from '@mini/shared/ui/Text'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'

const druk = { transform: [{ scale: 0.97 }], opacity: 0.85 }

/** Knop in de balk onderin; de kleuren komen van buiten omdat het scherm ook donker kan. */
export function BalkKnop({ label, icon, inkt, vlak = 'transparent', onPress }: { label: string; icon: IconName; inkt: string; vlak?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ flex: 1, height: 60, borderRadius: 30, backgroundColor: vlak, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, pressed && druk]}>
      <Icon name={icon} size={22} color={inkt} />
      <Txt weight={550} color={inkt} numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  )
}

export function RondeKnop({ label, icon, inkt, vlak, maat = 48, style, onPress }: { label: string; icon: IconName; inkt: string; vlak: string; maat?: number; style?: StyleProp<ViewStyle>; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [{ width: maat, height: maat, borderRadius: maat / 2, backgroundColor: vlak, alignItems: 'center', justifyContent: 'center' }, style, pressed && druk]}>
      <Icon name={icon} size={22} color={inkt} />
    </Pressable>
  )
}
