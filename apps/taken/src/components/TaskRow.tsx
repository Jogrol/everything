import { deadline } from '@mini/shared/todos/dates'
import { listTitle, type Todo } from '@mini/shared/todos/model'
import { Check } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Appear, Turn } from '@mini/shared/ui/motion'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

const urgencyInk = { late: color.danger, today: color.taken, calm: color.soft }

interface Props {
  todo: Todo
  steps: Todo[]
  today: string
  /** Voor wie, als er meer mensen in het huishouden zijn. */
  who?: string
  expanded?: boolean
  onToggle: (t: Todo) => void
  onOpen: (t: Todo) => void
  /** Ontbreekt bij afgeronde taken: die klappen niet uit. */
  onExpand?: (t: Todo) => void
  /** Verplaatsen zonder slepen, voor wie een schermlezer gebruikt. Ontbreekt bij afgeronde taken. */
  onNudge?: (t: Todo, action: string) => void
}

const sameSteps = (a: Todo[], b: Todo[]) => a.length === b.length && a.every((s, i) => s === b[i])
/** De stappen komen elke keer in een nieuwe lijst; het gaat erom of er iets in veranderde. */
const same = (a: Props, b: Props) => (Object.keys({ ...a, ...b }) as (keyof Props)[]).every((k) => (k === 'steps' ? sameSteps(a.steps, b.steps) : a[k] === b[k]))

export const TaskRow = memo(function TaskRow({ todo, steps, today, who, expanded, onToggle, onOpen, onExpand, onNudge }: Props) {
  const ready = steps.filter((s) => s.done).length
  const due = todo.due_date && !todo.done ? deadline(todo.due_date, today) : null
  const actions = onNudge && {
    accessibilityActions: [
      { name: 'up', label: 'Omhoog' },
      { name: 'down', label: 'Omlaag' },
      { name: 'other', label: `Naar ${listTitle(todo.list === 'soon' ? 'later' : 'soon')}` },
    ],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => onNudge(todo, e.nativeEvent.actionName),
  }
  return (
    <>
      <View style={styles.row}>
        <Tick todo={todo} share={steps.length ? ready / steps.length : undefined} onToggle={onToggle} style={styles.tick} />
        <Pressable accessibilityRole="button" accessibilityHint={actions && 'Houd vast om te verslepen'} onPress={() => onOpen(todo)} {...actions} style={styles.main}>
          <Txt weight={550} color={todo.done ? color.faint : color.ink} style={[{ lineHeight: 21 }, todo.done && styles.struck]}>
            {todo.title}
          </Txt>
          {(due || steps.length > 0 || who || todo.notes) && (
            <View style={styles.meta}>
              {due && (
                <Txt size={14} weight={due.urgency === 'calm' ? 400 : 550} color={urgencyInk[due.urgency]}>
                  {due.label}
                </Txt>
              )}
              {steps.length > 0 && (
                <Txt size={14} color={color.soft}>
                  {ready} van {steps.length}
                </Txt>
              )}
              {!!who && (
                <Txt size={14} color={color.soft}>
                  {who}
                </Txt>
              )}
              {!!todo.notes && (
                <View style={styles.note}>
                  <Icon name="posten" size={15} color={color.soft} />
                  <Txt size={14} color={color.soft}>
                    Notitie
                  </Txt>
                </View>
              )}
            </View>
          )}
        </Pressable>
        {onExpand && steps.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Stappen van ${todo.title}`} accessibilityState={{ expanded: !!expanded }} onPress={() => onExpand(todo)} style={styles.expand}>
            <Turn open={!!expanded}>
              <Icon name="neer" size={20} color={color.soft} />
            </Turn>
          </Pressable>
        )}
      </View>
      {expanded && steps.length > 0 && (
        <Appear rise={-8} style={styles.steps}>
          {steps.map((s) => (
            <View key={s.id} style={styles.step}>
              <Tick todo={s} onToggle={onToggle} style={{ width: 50 }} />
              <Txt size={16} color={s.done ? color.faint : color.ink} style={[{ flex: 1, paddingVertical: 8, paddingLeft: 4 }, s.done && styles.struck]}>
                {s.title}
              </Txt>
            </View>
          ))}
        </Appear>
      )}
    </>
  )
}, same)

function Tick({ todo, share, onToggle, style }: { todo: Todo; share?: number; onToggle: (t: Todo) => void; style: object }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={todo.title} accessibilityState={{ checked: todo.done }} onPress={() => onToggle(todo)} style={[styles.press, style]}>
      <Check on={todo.done} fill={color.taken} mark={color.white} edge={color.takenRand} share={share} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'stretch' },
  press: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 56 },
  main: { flex: 1, justifyContent: 'center', paddingVertical: 11, paddingRight: 14 },
  struck: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, marginTop: 2 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  expand: { width: 52, alignItems: 'center', justifyContent: 'center' },
  steps: { paddingLeft: 40, paddingRight: 16, paddingBottom: 10 },
  step: { flexDirection: 'row', alignItems: 'center' },
})
