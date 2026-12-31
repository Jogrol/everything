import type { Row } from '../lib/types'

export type ListId = 'soon' | 'later'
export const lists = [['soon', 'Binnenkort'], ['later', 'Later']] as const satisfies readonly (readonly [ListId, string])[]
export const listTitle = (id: ListId) => (id === 'later' ? 'Later' : 'Binnenkort')

export interface Todo extends Row {
  title: string
  notes: string | null
  due_date: string | null
  assignee: string | null
  done: boolean
  done_at: string | null
  list: ListId
  /** Gevuld bij een stap: de taak waar hij bij hoort. */
  parent_id: string | null
  position: number
}

export type TodoValues = Pick<Todo, 'title' | 'notes' | 'due_date' | 'assignee' | 'list'>

/** Een stap in het formulier; zonder id bestaat hij nog niet. */
export interface StepDraft {
  id: string | null
  title: string
  done: boolean
}

export const byPosition = (a: Todo, b: Todo) => a.position - b.position || a.created_at.localeCompare(b.created_at)

/** Open taken van een lijst, op volgorde. */
export const inList = (todos: Todo[], list: ListId) => todos.filter((t) => !t.parent_id && !t.done && t.list === list).sort(byPosition)
export const stepsOf = (todos: Todo[], id: string) => todos.filter((t) => t.parent_id === id).sort(byPosition)
export const finished = (todos: Todo[]) =>
  todos.filter((t) => !t.parent_id && t.done).sort((a, b) => (b.done_at ?? b.created_at).localeCompare(a.done_at ?? a.created_at))

/** Positie om `id` vóór `beforeId` te zetten (null = onderaan). `sorted` is de hele doellijst. */
export function positionBefore(sorted: Todo[], id: string, beforeId: string | null): number {
  const rest = sorted.filter((t) => t.id !== id)
  const found = rest.findIndex((t) => t.id === beforeId)
  const index = found < 0 ? rest.length : found
  const prev = rest[index - 1]?.position
  const next = rest[index]?.position
  if (prev === undefined) return next === undefined ? Date.now() : next - 1000
  return next === undefined ? prev + 1000 : (prev + next) / 2
}

/** Onderaan een lijst, ook als daar iets naartoe gesleept is dat verder ligt dan nu. */
export const positionLast = (sorted: Todo[], now = Date.now()) => Math.max(now, (sorted.at(-1)?.position ?? 0) + 1)

/** De taak die klaar is om af te ronden, als `id` zijn laatste open stap was. */
export function readyParent(todos: Todo[], id: string): Todo | null {
  const step = todos.find((t) => t.id === id)
  const parent = todos.find((t) => t.id === step?.parent_id)
  return parent && !parent.done && todos.every((t) => t.parent_id !== parent.id || t.id === id || t.done) ? parent : null
}

export interface DropList {
  list: ListId
  bottom: number
  rows: { id: string; top: number; height: number }[]
}

/** Waar een gesleepte taak terechtkomt op hoogte `y`. */
export function dropPlace(places: DropList[], y: number, id: string): { list: ListId; beforeId: string | null } | null {
  const place = places.find((p) => y < p.bottom) ?? places.at(-1)
  if (!place) return null
  const before = place.rows.find((r) => r.id !== id && y < r.top + r.height / 2)
  return { list: place.list, beforeId: before?.id ?? null }
}
