import { longDate, parseIso, weekdayName } from '@mini/shared/todos/dates'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { Pressable, StyleSheet, View } from 'react-native'
import { hoogte, opDag, verder, weekVan, type Afspraak } from '../agenda/dag'
import { Veeg } from './Veeg'

const HOOG = 136
const y = (m: number) => hoogte(m) * (HOOG - 16) + 8

/** De week als zeven dagen in blokjes, van 7 tot 23 uur. Veeg voor een andere week. `week` is een dag erin, `dag` de gekozen dag. */
export function Week({ week, dag, vandaag, nu, afspraken, onKies, onWeek }: { week: string; dag: string | null; vandaag: string; nu: number; afspraken: Afspraak[]; onKies: (iso: string) => void; onWeek: (iso: string) => void }) {
  return (
    <Veeg van={weekVan(week)[0]!} onVeeg={(kant) => onWeek(verder(week, kant, 'week', vandaag))} style={styles.week}>
      {weekVan(week).map((d) => {
        const stukken = opDag(afspraken, d)
        const aan = d === dag
        const isNu = d === vandaag
        return (
          <Pressable
            key={d}
            accessibilityRole="button"
            accessibilityState={{ selected: aan }}
            accessibilityLabel={`${longDate(d)}, ${stukken.length ? `${stukken.length} gepland` : 'vrij'}`}
            onPress={() => onKies(d)}
            style={({ pressed }) => [styles.dag, pressed && { opacity: 0.7 }]}
          >
            <Txt size={14} color={color.soft}>
              {weekdayName(d).slice(0, 2)}
            </Txt>
            <Txt weight={isNu ? 650 : 500} color={isNu ? color.agendaInkt : color.ink} style={{ marginBottom: 6 }}>
              {parseIso(d).getDate()}
            </Txt>
            <View style={[styles.pil, { backgroundColor: aan ? color.agenda : color.agendaPale }]}>
              {stukken.some((s) => s.heel) && <View style={[styles.heel, { backgroundColor: aan ? color.agendaInkt : color.agendaBlok }]} />}
              {stukken
                .filter((s) => !s.heel)
                .map((s) => (
                  <View
                    key={s.a.sleutel}
                    style={[styles.blok, { top: y(s.van), height: Math.max(5, y(s.tot) - y(s.van) - 1), backgroundColor: aan ? color.agendaInkt : color.agendaBlok, opacity: d < vandaag || (isNu && s.tot <= nu) ? 0.5 : 1 }]}
                  />
                ))}
              {isNu && <View style={[styles.nu, { top: y(nu) }]} />}
            </View>
          </Pressable>
        )
      })}
    </Veeg>
  )
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 6 },
  dag: { flex: 1, alignItems: 'center', gap: 2 },
  pil: { width: '100%', height: HOOG, borderRadius: 16, overflow: 'hidden' },
  blok: { position: 'absolute', left: 7, right: 7, borderRadius: 4 },
  heel: { position: 'absolute', left: 0, right: 0, top: 0, height: 5 },
  nu: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: color.ink },
})
