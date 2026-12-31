import { monthName, nextSaturday, parseIso, shift, shortDate } from '@mini/shared/todos/dates'
import type { Member } from '@mini/shared/todos/members'
import { lists, type ListId, type Todo } from '@mini/shared/todos/model'
import type { Todos } from '@mini/shared/todos/store'
import { Chip, Pill, Remove, Round, Segment } from '@mini/shared/ui/Buttons'
import { Field, type FieldRef } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { font, Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Calendar } from './Calendar'
import { Choice } from './Choice'
import { StepsField, type Draft } from './StepsField'

/** Een bestaande taak, of een nieuwe voor iemand. */
export type Editing = { todo: Todo } | { assignee: string | null }

interface Props {
  open: boolean
  onClose: () => void
  editing: Editing | null
  todos: Todos
  today: string
  /** Leeg zolang je de enige in het huishouden bent. */
  people: (readonly [Member['user_id'], string])[]
}

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function TaskSheet({ open, onClose, editing, todos, today, people }: Props) {
  const todo = editing && 'todo' in editing ? editing.todo : null
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [due, setDue] = useState<string | null>(null)
  const [assignee, setAssignee] = useState<string | null>(null)
  const [list, setList] = useState<ListId>('soon')
  const [steps, setSteps] = useState<Draft[]>([])
  const [typed, setTyped] = useState('')
  const [more, setMore] = useState(false)
  /** De maand die open staat, geteld vanaf deze; null = geen kalender. */
  const [month, setMonth] = useState<number | null>(null)
  const field = useRef<FieldRef>(null)
  const count = useRef(0)

  useEffect(() => {
    if (!open || !editing) return
    setTitle(todo?.title ?? '')
    setNotes(todo?.notes ?? '')
    setDue(todo?.due_date ?? null)
    setAssignee('assignee' in editing ? editing.assignee : editing.todo.assignee)
    setList(todo?.list === 'later' ? 'later' : 'soon')
    setSteps(todo ? todos.stepsOf(todo.id).map((s) => ({ key: s.id, id: s.id, title: s.title, done: s.done })) : [])
    setTyped('')
    setMore(!!todo)
    setMonth(null)
    if (todo) return
    const timer = setTimeout(() => field.current?.focus(), 120)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const withTyped = () => (typed.trim() ? [...steps, { key: `nieuw-${++count.current}`, id: null, title: upper(typed.trim()), done: false }] : steps)
  function addStep() {
    setSteps(withTyped())
    setTyped('')
  }

  function submit() {
    const name = upper(title.trim())
    if (!name) return
    onClose()
    const values = { title: name, notes: notes.trim() || null, due_date: due, assignee, list }
    const kept = withTyped().flatMap(({ id, title, done }) => (title.trim() ? [{ id, title: title.trim(), done }] : []))
    if (todo) todos.save(todo, values, kept)
    else todos.create(values, kept)
  }

  const quick = [[null, 'Geen'], [today, 'Vandaag'], [shift(today, 1), 'Morgen'], [nextSaturday(today), 'Weekend']] as const
  // Op vrijdag is morgen ook het weekend; dan is er één aan
  const chosen = quick.findIndex(([iso]) => iso === due)
  const now = parseIso(today)

  if (month !== null) {
    const shown = new Date(now.getFullYear(), now.getMonth() + month, 1, 12)
    return (
      <Sheet
        open={open}
        onClose={() => setMonth(null)}
        title={
          <View style={styles.month}>
            <Title style={{ flex: 1 }}>
              {upper(monthName(shown.getMonth()))} {shown.getFullYear()}
            </Title>
            {month > 0 && <Round label="Vorige maand" icon="terug" size={21} style={styles.arrow} onPress={() => setMonth(month - 1)} />}
            <Round label="Volgende maand" icon="door" size={21} style={styles.arrow} onPress={() => setMonth(month + 1)} />
          </View>
        }
        footer={<Pill pale label="Terug" onPress={() => setMonth(null)} />}
      >
        <Calendar
          year={shown.getFullYear()}
          month={shown.getMonth()}
          today={today}
          value={due}
          onPick={(iso) => {
            setDue(iso)
            setMonth(null)
          }}
        />
      </Sheet>
    )
  }

  function openCalendar() {
    const at = due ? parseIso(due) : now
    setMonth(Math.max(0, (at.getFullYear() - now.getFullYear()) * 12 + at.getMonth() - now.getMonth()))
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        todo ? (
          <Txt size={15} color={color.soft} accessibilityRole="header">
            Taak
          </Txt>
        ) : (
          'Nieuwe taak'
        )
      }
      top={
        <Field
          ref={field}
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={submit}
          accessibilityLabel="Taak"
          placeholder="Wat moet er gebeuren?"
          autoComplete="off"
          returnKeyType="done"
          style={{ minHeight: 60, borderRadius: 20, fontFamily: font(550), fontSize: 18 }}
        />
      }
      footer={
        <>
          {todo && (
            <Remove
              label="Verwijder taak"
              onPress={() => {
                onClose()
                todos.remove(todo)
              }}
            />
          )}
          {!more && <Pill pale label="Meer" onPress={() => setMore(true)} style={{ flexGrow: 0, flexBasis: 104 }} />}
          <Pill label={todo ? 'Bewaar' : 'Voeg toe'} icon="vink" disabled={!title.trim()} onPress={submit} />
        </>
      }
    >
      {more && (
        <Part label="Stappen">
          <StepsField steps={steps} onChange={setSteps} typed={typed} onType={setTyped} onAdd={addStep} />
        </Part>
      )}
      {more && <Field value={notes} onChangeText={setNotes} accessibilityLabel="Notitie" placeholder="Notitie" multiline style={{ minHeight: 74, borderRadius: 20, fontSize: 16 }} />}
      <Part label="Lijst">
        <Segment tall options={lists} value={list} onChange={setList} />
      </Part>
      <Part label="Deadline">
        <View style={styles.chips}>
          {quick.map(([iso, label], i) => (
            <Chip key={label} label={label} on={i === chosen} fill={color.taken} onPress={() => setDue(iso)} />
          ))}
          <Chip label={chosen < 0 && due ? upper(shortDate(due)) : 'Datum'} on={chosen < 0} fill={color.taken} onPress={openCalendar} />
        </View>
      </Part>
      {people.length > 0 && (
        <Part label="Voor wie">
          <Choice max={3} options={[['', 'Samen'], ...people]} value={assignee ?? ''} onChange={(id) => setAssignee(id || null)} />
        </Part>
      )}
    </Sheet>
  )
}

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 7 }}>
      <Txt size={15} weight={550} color={color.soft} style={{ marginHorizontal: 4 }}>
        {label}
      </Txt>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrow: { width: 48, height: 48, backgroundColor: color.pale },
})
