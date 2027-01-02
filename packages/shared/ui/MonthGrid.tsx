import { Pressable, StyleSheet, View } from 'react-native'
import { monthGrid, monthName } from '../todos/dates'
import { Txt } from './Text'
import { color } from './theme'

const WEEK = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']

interface Props {
  year: number
  month: number
  today: string
  value: string | null
  onPick: (iso: string) => void
  /** Vulling van de gekozen dag, met `ink` erop. */
  fill: string
  ink?: string
  /** Rand om vandaag; standaard de vulling. */
  edge?: string
  /** Hoeveel er op een dag staat: hoogstens drie stippen in `dot`. */
  count?: (iso: string) => number
  dot?: string
}

/** Een maand om een dag in te kiezen, van maandag tot en met zondag. */
export function MonthGrid({ year, month, today, value, onPick, fill, ink = color.white, edge = fill, count, dot = fill }: Props) {
  return (
    <View style={{ gap: 3 }}>
      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {WEEK.map((d) => (
          <Txt key={d} size={14} color={color.soft} style={styles.cell}>
            {d}
          </Txt>
        ))}
      </View>
      {monthGrid(year, month).map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((day, j) => {
            const on = day?.iso === value
            const n = day && count ? count(day.iso) : 0
            return (
              <View key={j} style={styles.cell}>
                {day && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${day.day} ${monthName(month)}${n ? `, ${n} gepland` : ''}`}
                    accessibilityState={{ selected: on }}
                    hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
                    onPress={() => onPick(day.iso)}
                    style={[styles.day, day.iso === today && { borderWidth: 1.5, borderColor: edge }, on && { backgroundColor: fill }]}
                  >
                    <Txt size={16} weight={500} color={on ? ink : day.iso < today ? color.faint : color.ink} style={count && { lineHeight: 19 }}>
                      {day.day}
                    </Txt>
                    {count && (
                      <View style={styles.dots}>
                        {Array.from({ length: Math.min(3, n) }, (_, k) => (
                          <View key={k} style={[styles.dot, { backgroundColor: on ? ink : dot }]} />
                        ))}
                      </View>
                    )}
                  </Pressable>
                )}
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', textAlign: 'center' },
  day: { width: 45, height: 45, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 3, height: 5, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
})
