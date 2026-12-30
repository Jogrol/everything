import type { ShoppingItem } from '@mini/shared/shopping/store'
import { CheckBox } from '@mini/shared/ui/Buttons'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated'

/** Tik = afvinken, lang indrukken = menu. */
export function ItemRow({ item, onToggle, onHold }: { item: ShoppingItem; onToggle: () => void; onHold: () => void }) {
  return (
    <Animated.View layout={LinearTransition.duration(300)} entering={FadeIn.duration(250)}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        accessibilityHint="Houd ingedrukt voor meer"
        delayLongPress={450}
        onPress={onToggle}
        onLongPress={onHold}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      >
        <CheckBox checked={item.checked} mark={color.boodschappen} />
        <View style={{ flex: 1 }}>
          <Txt size={19} weight={500} style={item.checked && { textDecorationLine: 'line-through' }}>
            {item.name}
          </Txt>
          {item.not_at_jumbo && (
            <Txt size={14} weight={500}>
              niet bij Jumbo
            </Txt>
          )}
        </View>
        {!!item.quantity && (
          <Txt size={17} weight={500} num>
            {item.quantity}
          </Txt>
        )}
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    paddingVertical: 6,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(27,26,23,0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
})
