import type { ShoppingItem } from '@mini/shared/shopping/store'
import { Check } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

/** Tik = afvinken, lang indrukken = menu. `atJumbo` toont of het in het Jumbo-mandje ligt; zonder mandje blijft die plek weg. */
export const ItemRow = memo(function ItemRow({ item, atJumbo, onToggle, onHold }: { item: ShoppingItem; atJumbo?: boolean; onToggle: (item: ShoppingItem) => void; onHold: (item: ShoppingItem) => void }) {
  return (
    <Animated.View entering={FadeIn.duration(250)}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        accessibilityHint="Houd ingedrukt voor meer"
        delayLongPress={450}
        onPress={() => onToggle(item)}
        onLongPress={() => onHold(item)}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.paper }]}
      >
        <Check on={item.checked} fill={color.boodschappen} edge={color.boodschappenRand} />
        <View style={{ flex: 1 }}>
          <Txt size={18} weight={550} color={item.checked ? color.faint : color.ink} style={item.checked && { textDecorationLine: 'line-through' }}>
            {item.name}
          </Txt>
          {item.not_at_jumbo && (
            <Txt size={14} color={color.faint}>
              Niet bij Jumbo
            </Txt>
          )}
        </View>
        {!!item.quantity && (
          <Txt size={16} color={color.faint}>
            {item.quantity}
          </Txt>
        )}
        {atJumbo !== undefined && (
          <View accessible={atJumbo} accessibilityLabel={atJumbo ? 'In je Jumbo-mandje' : undefined} style={{ width: 20 }}>
            {atJumbo && <Icon name="kar" size={20} color={color.boodschappenInkt} />}
          </View>
        )}
      </Pressable>
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  row: { minHeight: 60, paddingVertical: 8, paddingLeft: 16, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
})
