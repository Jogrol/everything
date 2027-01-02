import type { Row } from './types'

/** Een wijziging die al in beeld is en nog naar Thuis moet. Blijft op het toestel staan tot hij daar is. */
export type Op<T extends Row> =
  | { kind: 'insert'; row: T }
  /** `old`: de velden van voor de wijziging, om terug te kunnen. */
  | { kind: 'update'; id: string; patch: Partial<T>; old: Partial<T> }
  | { kind: 'remove'; rows: T[] }

export const idsOf = <T extends Row>(op: Op<T>): string[] => (op.kind === 'insert' ? [op.row.id] : op.kind === 'update' ? [op.id] : op.rows.map((r) => r.id))

/** Moet `later` wachten op `earlier`? Bij hetzelfde ding, en bij een stap van een taak die zelf nog onderweg is. */
export function follows<T extends Row>(later: Op<T>, earlier: Op<T>) {
  const ids = idsOf(earlier)
  const parent = later.kind === 'insert' ? (later.row as { parent_id?: string | null }).parent_id : null
  return idsOf(later).some((id) => ids.includes(id)) || (!!parent && ids.includes(parent))
}

export function apply<T extends Row>(rows: T[], op: Op<T>): T[] {
  if (op.kind === 'insert') return rows.some((r) => r.id === op.row.id) ? rows : [...rows, op.row]
  if (op.kind === 'update') return rows.map((r) => (r.id === op.id ? { ...r, ...op.patch } : r))
  const gone = new Set(idsOf(op))
  return rows.filter((r) => !gone.has(r.id))
}

/** Alleen deze wijziging terug, niet wat er intussen bij kwam. */
export function revert<T extends Row>(rows: T[], op: Op<T>): T[] {
  if (op.kind === 'insert') return rows.filter((r) => r.id !== op.row.id)
  if (op.kind === 'update') return rows.map((r) => (r.id === op.id ? { ...r, ...op.old } : r))
  const here = new Set(rows.map((r) => r.id))
  return [...rows, ...op.rows.filter((r) => !here.has(r.id))].sort((a, b) => a.created_at.localeCompare(b.created_at))
}

/** Wat gelijk bleef houdt hetzelfde object, zodat alleen regels die echt veranderden opnieuw getekend worden. */
export function reuse<T extends Row>(before: T[], after: T[]): T[] {
  const old = new Map(before.map((r) => [r.id, r]))
  const next = after.map((r) => {
    const was = old.get(r.id)
    return was && (was === r || JSON.stringify(was) === JSON.stringify(r)) ? was : r
  })
  return next.length === before.length && next.every((r, i) => r === before[i]) ? before : next
}
