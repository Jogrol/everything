import { fresh } from '@mini/shared/agent/data'
import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { best, findOne } from '@mini/shared/agent/find'
import { home } from '@mini/shared/agent/screen'
import { session } from '@mini/shared/lib/session'
import { members } from '@mini/shared/todos/members'
import { finished, inList, stepsOf, type Todo } from '@mini/shared/todos/model'

const close = { label: 'Terug', run: () => home({ start: 'lijst' }) } as const

/** "mij", "samen", "alles" of een naam wordt de keuze bovenaan de lijst. */
function filterFor(who: string) {
  const all = members.get()
  if (all.length < 2) throw new Refusal('Je bent de enige in dit huishouden, dus er valt niets te kiezen.')
  if (/^(alles|iedereen)$/i.test(who)) return 'all'
  if (/^samen$/i.test(who)) return 'together'
  const person = /^(mij|mezelf|ik)$/i.test(who) ? session.get().userId : best(all, who, (m) => m.display_name)?.user_id
  if (!person) throw new Refusal(`${who} zit niet in dit huishouden. Wel: ${all.map((m) => m.display_name).join(', ')}.`)
  return person
}

const brief = (t: Todo) => ({ id: t.id, titel: t.title, deadline: t.due_date })

/** Wat je in Taken ziet en opent, voor Claude. Taken toevoegen, wijzigen, afvinken en verplaatsen gaat via de connector van Thuis; de app laat dat vanzelf zien. */
const open = defineAction({
  name: 'open',
  description:
    'Laat iets zien in de app Taken: de lijst (eventueel van één persoon), één taak, of wat is afgerond. Voor "laat ... zien", "wat moet ik nog doen". Toevoegen, wijzigen, afvinken en verplaatsen doe je met de gewone taken-tools.',
  input: {
    scherm: { type: 'string', options: ['lijst', 'taak', 'afgerond'], description: 'Wat er open moet' },
    taak: { type: 'string', optional: true, description: 'Titel of id, bij scherm = taak' },
    voor: { type: 'string', optional: true, description: 'Van wie: mij, samen, alles of een naam, bij scherm = lijst' },
  },
  async run({ scherm, taak, voor }) {
    const all = (await fresh<Todo>('todos')).items.get()
    if (scherm === 'taak') {
      const roots = all.filter((t) => !t.parent_id)
      const open = roots.filter((t) => !t.done)
      const todo = findOne(taak && roots.some((t) => t.done && t.id === taak) ? roots : open, taak ?? '', (t) => t.title, 'De taak')
      home({ start: 'taak', id: todo.id })
      return { result: { ...brief(todo), notitie: todo.notes, stappen: stepsOf(all, todo.id).map((s) => ({ id: s.id, titel: s.title, klaar: s.done })) }, said: `opende ${todo.title}`, back: close }
    }
    if (scherm === 'afgerond') {
      home({ start: 'afgerond' })
      return { result: finished(all).slice(0, 30).map(brief), said: 'opende wat is afgerond' }
    }
    const filter = voor ? filterFor(voor) : ''
    home({ start: 'lijst', voor: filter })
    const mine = (t: Todo) => !filter || filter === 'all' || (filter === 'together' ? !t.assignee : t.assignee === filter)
    return {
      result: { binnenkort: inList(all, 'soon').filter(mine).map(brief), later: inList(all, 'later').filter(mine).map(brief) },
      said: !voor || filter === 'all' ? 'opende je taken' : `toont de taken voor ${filter === 'together' ? 'samen' : filter === session.get().userId ? 'jou' : voor}`,
      back: filter && filter !== 'all' ? { label: 'Terug', run: () => home({ start: 'lijst', voor: 'all' }) } : undefined,
    }
  },
})

const verras = defineAction({
  name: 'verras_me',
  description: 'De knop "Verras me" in Taken: trekt een willekeurige taak uit Later en laat de kaart zien. Zegt de gebruiker daarna dat het die wordt, zet hem dan met move_todo bovenaan soon.',
  input: {},
  async run() {
    const all = (await fresh<Todo>('todos')).items.get()
    const later = inList(all, 'later')
    const todo = later[Math.floor(Math.random() * later.length)]
    if (!todo) throw new Refusal('Er staat niets bij Later.')
    home({ start: 'verras', id: todo.id })
    return { result: { ...brief(todo), stappen: stepsOf(all, todo.id).map((s) => ({ titel: s.title, klaar: s.done })) }, said: `trok ${todo.title}`, back: close }
  },
})

export const acties: readonly AnyAction[] = [open, verras]
