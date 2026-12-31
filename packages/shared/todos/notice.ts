import type { Difference } from '../lib/remote'
import { listTitle, type Todo } from './model'

/** Zegt in gewone taal wat er buiten de app om veranderde. `todos` is alles van voor en na, om taken bij stappen te vinden. */
export function describeTodos({ added, removed, changed }: Difference<Todo>, todos: Todo[]): string | null {
  // Een taak met zijn stappen telt als één ding
  const alone = (rows: Todo[]) => rows.filter((r) => !r.parent_id || !rows.some((p) => p.id === r.parent_id))
  const plus = alone(added)
  const minus = alone(removed)
  const all = [...plus, ...minus, ...changed.map((c) => c.after)]
  const first = all[0]
  if (!first) return null
  if (all.length > 1) {
    const roots = new Set(all.map((t) => t.parent_id ?? t.id))
    if (roots.size === 1) {
      const root = todos.find((t) => t.id === [...roots][0])
      if (root) return `${root.title} is gewijzigd`
    }
    const n = roots.size
    return `${n} taken ${all.length === plus.length && plus.every((t) => !t.parent_id) ? 'toegevoegd' : all.length === minus.length && minus.every((t) => !t.parent_id) ? 'verwijderd' : 'gewijzigd'}`
  }
  if (plus.length) return `${first.title} is toegevoegd`
  if (minus.length) return `${first.title} is verwijderd`
  const { before, after } = changed[0]!
  if (before.done !== after.done) return after.done ? `${after.title} is afgevinkt` : `${after.title} staat weer open`
  if (before.list !== after.list) return `${after.title} staat nu bij ${listTitle(after.list)}`
  return `${after.title} is gewijzigd`
}

/** Thuis bewaart eerst de taak en daarna de stappen; die horen in één melding, met één weg terug. */
export function joinSteps(earlier: Difference<Todo> | null, now: Difference<Todo>): Difference<Todo> {
  const late = !!earlier && !!now.added.length && !now.removed.length && !now.changed.length && now.added.every((s) => earlier.added.some((t) => t.id === s.parent_id))
  return late ? { ...earlier, added: [...earlier.added, ...now.added] } : now
}
