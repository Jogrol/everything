import { isoDate, monthName, parseIso } from '@mini/shared/todos/dates'
import { Round } from '@mini/shared/ui/Buttons'
import { MonthGrid } from '@mini/shared/ui/MonthGrid'
import { Txt } from '@mini/shared/ui/Text'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import { StyleSheet, View } from 'react-native'
import { hoofdletter } from '../agenda/dag'
import { Veeg } from './Veeg'

/** Een maand met pijlen ernaast; vegen mag ook. `maand` is een dag in die maand. */
export function Maand({ maand, dag, vandaag, aantal, onKies, onMaand }: { maand: string; dag: string; vandaag: string; aantal?: (iso: string) => number; onKies: (iso: string) => void; onMaand: (iso: string) => void }) {
  const d = parseIso(maand)
  const naar = (k: number) => {
    const m = isoDate(new Date(d.getFullYear(), d.getMonth() + k, 1, 12))
    onMaand(m.slice(0, 7) === vandaag.slice(0, 7) ? vandaag : m)
  }
  return (
    <View style={styles.kaart}>
      <View style={styles.kop}>
        <Round label="Vorige maand" icon="terug" size={20} box={48} onPress={() => naar(-1)} />
        <Txt weight={550} accessibilityLiveRegion="polite">
          {hoofdletter(monthName(d.getMonth()))} {d.getFullYear()}
        </Txt>
        <Round label="Volgende maand" icon="door" size={20} box={48} onPress={() => naar(1)} />
      </View>
      <Veeg van={maand.slice(0, 7)} onVeeg={naar}>
        <MonthGrid year={d.getFullYear()} month={d.getMonth()} today={vandaag} value={dag} onPick={onKies} fill={color.agenda} ink={color.ink} edge={color.agendaBlok} dot={color.agendaBlok} count={aantal} />
      </Veeg>
    </View>
  )
}

const styles = StyleSheet.create({
  kaart: { padding: 10, paddingBottom: 12, borderRadius: radius.card, overflow: 'hidden', backgroundColor: color.white, boxShadow: shadow.card },
  kop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
