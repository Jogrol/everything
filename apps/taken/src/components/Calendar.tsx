import { monthGrid, monthName } from '@mini/shared/todos/dates'
import { Txt } from '@mini/shared/ui/Text'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import { Pressable, StyleSheet, View } from 'react-native'

const WEEK = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']

export function Calendar({ year, month, today, value, onPick }: { year: number; month: number; today: string; value: string | null; onPick: (iso: string) => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {WEEK.map((d) => (
          <Txt key={d} size={13} color={color.soft} style={styles.cell}>
            {d}
          </Txt>
        ))}
      </View>
      {monthGrid(year, month).map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((day, j) => (
            <View key={j} style={styles.cell}>
              {day && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${day.day} ${monthName(month)}`}
                  accessibilityState={{ selected: day.iso === value }}
                  onPress={() => onPick(day.iso)}
                  style={[styles.day, day.iso === today && styles.today, day.iso === value && styles.chosen]}
                >
                  <Txt size={16} weight={500} color={day.iso === value ? color.white : day.iso < today ? color.faint : color.ink}>
                    {day.day}
                  </Txt>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { paddingTop: 14, paddingHorizontal: 8, paddingBottom: 12, gap: 3, borderRadius: radius.group, backgroundColor: color.white, boxShadow: shadow.card },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', textAlign: 'center' },
  day: { width: 45, height: 45, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: color.taken },
  chosen: { backgroundColor: color.taken },
})
