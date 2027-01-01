import { categoryOf, centsPer, exact, money, titleOf, type Cost, type Period } from '@mini/shared/costs/model'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { groundOf } from '../view'

const other = { month: 'per maand', year: 'per jaar' }

/** Een post. Geef `onPress` uit `useStable`, dan tekent alleen de post die verandert zich opnieuw. Met `kind` staat de soort erbij, voor lijsten waar soorten door elkaar staan. */
export const CostRow = memo(function CostRow({ cost, period, kind, onPress }: { cost: Cost; period: Period; kind?: boolean; onPress: (cost: Cost) => void }) {
  const about = kind
    ? titleOf(categoryOf(cost)) + (cost.variable ? ', wisselt' : '')
    : [cost.variable && 'Wisselt', cost.period !== period && `€\u00a0${exact(cost.amount_cents)} ${other[cost.period]}`, cost.notes].filter(Boolean).join(', ')
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Wijzig deze post" onPress={() => onPress(cost)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.paper }]}>
      {kind && <View style={[styles.mark, { backgroundColor: groundOf(categoryOf(cost)) }]} />}
      <View style={{ flex: 1 }}>
        <Txt weight={550}>{cost.name}</Txt>
        {!!about && (
          <Txt size={14} color={color.faint}>
            {about}
          </Txt>
        )}
      </View>
      <Txt weight={550}>{money(centsPer(cost, period))}</Txt>
    </Pressable>
  )
})

const styles = StyleSheet.create({
  row: { minHeight: 66, paddingVertical: 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 10, height: 34, borderRadius: 5 },
})
