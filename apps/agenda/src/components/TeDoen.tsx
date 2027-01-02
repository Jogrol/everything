import { openApp } from '@mini/shared/lib/apps'
import { useSession } from '@mini/shared/lib/session'
import { deadline, shortDate } from '@mini/shared/todos/dates'
import { useTodos } from '@mini/shared/todos/store'
import type { Todo } from '@mini/shared/todos/model'
import { Check, Group } from '@mini/shared/ui/Buttons'
import { SectionHead } from '@mini/shared/ui/Cards'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

/** Taken met een datum van `van` tot en met `tot`, uit de app Taken. Alleen als je daar bent ingelogd. */
export function TeDoen(p: { van: string; tot: string; vandaag: string }) {
  const { userId, household } = useSession()
  return userId && household ? <Lijst key={household.id} {...p} /> : null
}

function Lijst({ van, tot, vandaag }: { van: string; tot: string; vandaag: string }) {
  const { todos, toggle } = useTodos()
  // Wat je hier afvinkt blijft staan tot je ergens anders kijkt, zodat je het terug kunt zetten
  const [net, zetNet] = useState<string[]>([])
  useEffect(() => zetNet([]), [van, tot])
  const metVandaag = van <= vandaag && vandaag <= tot
  const hoort = (t: Todo) => !t.parent_id && !!t.due_date && t.due_date <= tot && (metVandaag || t.due_date >= van) && (!t.done || net.includes(t.id))
  const taken = todos.filter(hoort).sort((a, b) => a.due_date!.localeCompare(b.due_date!) || a.position - b.position)
  if (!taken.length) return null
  return (
    <View>
      <SectionHead title="Te doen" ink={color.agendaInkt} />
      <Group>
        {taken.map((t) => (
          <View key={t.id} style={styles.rij}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: t.done }}
              accessibilityLabel={t.title}
              onPress={() => {
                zetNet((nu) => [...nu, t.id])
                toggle(t)
              }}
              style={styles.vink}
            >
              <Check on={t.done} fill={color.taken} mark={color.white} edge={color.takenRand} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t.title}, open Taken`} onPress={() => openApp('taken')} style={styles.tekst}>
              <Txt weight={550} color={t.done ? color.soft : color.ink} style={[{ flex: 1 }, t.done && { textDecorationLine: 'line-through' }]}>
                {t.title}
              </Txt>
              <Txt size={15} color={t.due_date! < vandaag && !t.done ? color.danger : color.soft}>
                {t.due_date! < vandaag && !t.done ? deadline(t.due_date!, vandaag).label : van === tot || t.due_date === vandaag ? 'Taken' : shortDate(t.due_date!)}
              </Txt>
            </Pressable>
          </View>
        ))}
      </Group>
    </View>
  )
}

const styles = StyleSheet.create({
  rij: { flexDirection: 'row', minHeight: 66 },
  vink: { width: 62, alignItems: 'center', justifyContent: 'center' },
  tekst: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 18, paddingVertical: 8 },
})
