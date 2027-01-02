import { randomUUID } from 'expo-crypto'
import { useEffect } from 'react'
import { getCollection, type Collection } from '../lib/collection'
import { haptic } from '../lib/platform'
import { difference, type Difference } from '../lib/remote'
import { useSession } from '../lib/session'
import { useStore } from '../lib/store'
import { toast, toastUndo } from '../lib/toast'
import { byPosition, finished, inList, positionBefore, positionLast, readyParent, stepsOf, type ListId, type StepDraft, type Todo, type TodoValues } from './model'
import { describeTodos, joinSteps } from './notice'

/** Wat een melding waard is; alleen een andere volgorde is dat niet. */
const watched = ['title', 'notes', 'due_date', 'assignee', 'done', 'list', 'parent_id'] as const satisfies readonly (keyof Todo)[]
const kept = [...watched, 'done_at', 'position'] as const

const valuesOf = (t: Todo) => Object.fromEntries(kept.map((f) => [f, t[f]])) as Partial<Todo>

/** Zet taken neer met hun stappen. De lijst zelf zorgt dat een stap pas na zijn taak naar Thuis gaat. */
async function putBack(col: Collection<Todo>, rows: Todo[]) {
  const parents = Promise.all(rows.filter((r) => !r.parent_id).map((r) => col.insert(r)))
  const known = new Set(col.items.get().map((t) => t.id))
  await Promise.all([parents, ...rows.filter((r) => r.parent_id && known.has(r.parent_id)).map((r) => col.insert(r))])
}

/** Zet precies deze verschillen terug. */
export async function undoDifference(col: Collection<Todo>, d: Difference<Todo>) {
  if (d.added.length) col.remove(d.added.map((t) => t.id))
  for (const { before } of d.changed) col.update(before.id, valuesOf(before))
  await putBack(col, d.removed)
}

export function useTodos() {
  const { household } = useSession()
  const col = getCollection<Todo>('todos', household?.id ?? '')
  const todos = useStore(col.items)
  const loading = useStore(col.loading)
  const missing = useStore(col.missing)
  /** De laatste stand, ook in een knop van een melding van even geleden. */
  const now = () => col.items.get()

  const setDone = (id: string, done: boolean) => col.update(id, { done, done_at: done ? new Date().toISOString() : null })

  function toggle(t: Todo) {
    const ready = t.done ? null : readyParent(now(), t.id)
    haptic(t.done ? 'light' : 'success')
    setDone(t.id, !t.done)
    if (ready) toast(`Alles van ${ready.title} is klaar`, { label: 'Rond af', run: () => setDone(ready.id, true) }, 6000)
  }

  async function addSteps(parentId: string, steps: StepDraft[]) {
    const start = positionLast(stepsOf(now(), parentId))
    await Promise.all(steps.map((s, i) => col.insert({ ...blank, title: s.title, done: s.done, done_at: s.done ? new Date().toISOString() : null, parent_id: parentId, position: start + i })))
  }

  function drop(targets: Todo[], text: string) {
    const ids = new Set(targets.map((t) => t.id))
    const rows = now().filter((t) => ids.has(t.id) || (t.parent_id && ids.has(t.parent_id)))
    col.remove(rows.map((r) => r.id))
    toastUndo(text, () => putBack(col, rows))
  }

  return {
    todos,
    loading,
    missing,
    refresh: col.refresh,
    waiting: col.waiting,
    toggle,
    done: finished(todos),
    inList: (list: ListId) => inList(todos, list),
    stepsOf: (id: string) => stepsPerTask(todos).get(id) ?? none,

    move(id: string, list: ListId, beforeId: string | null) {
      col.update(id, { list, position: positionBefore(inList(now(), list), id, beforeId) })
    },

    /** Bovenaan Binnenkort, met een weg terug. */
    promote(t: Todo) {
      const soon = inList(now(), 'soon')
      col.update(t.id, { list: 'soon', position: positionBefore(soon, t.id, soon[0]?.id ?? null) })
      haptic('success')
      toastUndo(`${t.title} staat bovenaan Binnenkort`, () => col.update(t.id, { list: t.list, position: t.position }))
    },

    async create(values: TodoValues, steps: StepDraft[]) {
      haptic()
      // De stappen gaan vanzelf na hun taak de deur uit
      const id = randomUUID()
      await Promise.all([col.insert({ ...blank, ...values, id, position: positionLast(inList(now(), values.list)) }), addSteps(id, steps)])
    },

    /** Bewaart alleen wat veranderd is, met een weg terug. */
    async save(t: Todo, values: TodoValues, steps: StepDraft[]) {
      const old = stepsOf(now(), t.id)
      const patch = Object.fromEntries(Object.entries(values).filter(([k, v]) => t[k as keyof TodoValues] !== v)) as Partial<Todo>
      if (patch.list) patch.position = positionLast(inList(now(), patch.list))
      const gone = old.filter((s) => !steps.some((d) => d.id === s.id))
      const fresh = steps.filter((d) => !d.id)
      const edits = old.flatMap((s) => {
        const d = steps.find((x) => x.id === s.id)
        if (!d || (d.title === s.title && d.done === s.done)) return []
        return [{ step: s, patch: { title: d.title, ...(d.done !== s.done && { done: d.done, done_at: d.done ? new Date().toISOString() : null }) } }]
      })
      if (!Object.keys(patch).length && !gone.length && !fresh.length && !edits.length) return
      const known = new Set(old.map((s) => s.id))

      if (Object.keys(patch).length) col.update(t.id, patch)
      if (gone.length) col.remove(gone.map((s) => s.id))
      for (const e of edits) col.update(e.step.id, e.patch)
      if (fresh.length) addSteps(t.id, fresh)
      toastUndo(`${values.title} is gewijzigd`, () => {
        const added = stepsOf(now(), t.id).filter((s) => !known.has(s.id))
        undoDifference(col, { added, removed: gone, changed: [{ before: t, after: t }, ...edits.map((e) => ({ before: e.step, after: e.step }))] })
      })
    },

    remove: (t: Todo) => drop([t], `${t.title} is verwijderd`),
    clearDone() {
      const list = finished(now())
      haptic()
      drop(list, `${list.length} afgeronde ${list.length === 1 ? 'taak' : 'taken'} gewist`)
    },
  }
}
export type Todos = ReturnType<typeof useTodos>

const blank = { notes: null, due_date: null, assignee: null, done: false, done_at: null, list: 'soon' as ListId, parent_id: null }

/** Elke regel vraagt zijn stappen; zo lopen we alle taken maar één keer langs. */
const perTask = new WeakMap<Todo[], Map<string, Todo[]>>()
const none: Todo[] = []
function stepsPerTask(todos: Todo[]) {
  let found = perTask.get(todos)
  if (!found) {
    found = new Map()
    for (const t of todos) if (t.parent_id) found.get(t.parent_id)?.push(t) ?? found.set(t.parent_id, [t])
    for (const steps of found.values()) steps.sort(byPosition)
    perTask.set(todos, found)
  }
  return found
}

const SHOWN = 9000

/** Laat zien wat Claude, Thuis of een andere telefoon veranderde. */
export function useTodoNotices() {
  const { household } = useSession()
  const hid = household?.id ?? ''
  useEffect(() => {
    const col = getCollection<Todo>('todos', hid)
    let last: { changes: Difference<Todo>; at: number } | null = null
    return col.onRemote((before, after) => {
      const found = difference(before, after, watched)
      const changes = joinSteps(last && Date.now() - last.at < SHOWN ? last.changes : null, found)
      const text = describeTodos(changes, [...after, ...before])
      if (!text) return
      last = { changes, at: Date.now() }
      toastUndo(text, () => undoDifference(col, changes), SHOWN)
    })
  }, [hid])
}
