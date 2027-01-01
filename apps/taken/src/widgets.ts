import { feedWidgets } from '@mini/shared/lib/feedWidgets'
import { widget } from '@mini/shared/lib/widget'
import { deadline, isoDate } from '@mini/shared/todos/dates'
import { inList, stepsOf, type Todo } from '@mini/shared/todos/model'
import { color } from '@mini/shared/ui/theme'

const look = { naam: 'Taken', open: 'taken:///', kleur: color.taken, inkt: color.white, icon: require('../assets/icon.png') as number }
const list = widget('TakenLijst', 'lijst', look)
const strip = widget('TakenRegel', 'strook', look)
const ink = { late: color.danger, today: color.taken, calm: color.soft }

/** Wat het eerst moet: te laat en vandaag vooraan, dan de volgorde die je zelf koos. */
function ordered(rows: Todo[]) {
  const today = isoDate(new Date())
  const pressing = (t: Todo) => (t.due_date && t.due_date <= today ? t.due_date : '9')
  return [...inList(rows, 'soon').sort((a, b) => pressing(a).localeCompare(pressing(b))), ...inList(rows, 'later')]
}

function line(t: Todo, rows: Todo[]) {
  const due = t.due_date ? deadline(t.due_date, isoDate(new Date())) : null
  const steps = stepsOf(rows, t.id)
  const s = due?.label ?? (steps.length ? `${steps.filter((x) => x.done).length} van ${steps.length}` : undefined)
  return { id: t.id, t: t.title, s, kleur: due ? ink[due.urgency] : color.soft, af: t.done }
}

feedWidgets<Todo>({
  table: 'todos',
  async draw(rows) {
    const open = ordered(rows)
    await strip.show({
      boven: open[0]?.title ?? 'Alles gedaan',
      onder: open.length > 1 ? `en nog ${open.length - 1}` : open.length ? 'Verder niets' : 'Taken',
      plus: { open: 'taken:///?start=toevoegen', label: 'Nieuwe taak' },
    })
  },
  list: {
    widget: list,
    state(rows, show) {
      const open = ordered(rows)
      const kept = show.flatMap((id) => rows.find((t) => t.id === id) ?? [])
      const shown = [...kept, ...open.filter((t) => !show.includes(t.id))].slice(0, 3)
      return { titel: 'Te doen', aantal: open.length, leeg: 'Alles gedaan', rijen: shown.map((t) => line(t, rows)) }
    },
    isDone: (t) => t.done,
    setDone: (done) => ({ done, done_at: done ? new Date().toISOString() : null }),
  },
})
