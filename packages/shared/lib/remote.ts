import type { Collection } from './collection'
import type { Row } from './types'

/** Wat er buiten deze app om veranderde: via Claude, Thuis of een andere telefoon. */
export interface Difference<T> {
  added: T[]
  removed: T[]
  changed: { before: T; after: T }[]
}

/** Zelfde inhoud, zelfde tekst; de database bewaart velden soms in een andere volgorde. */
const canonical = (value: unknown): string =>
  JSON.stringify(value ?? null, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  )

export function difference<T extends Row>(before: T[], after: T[], fields: readonly (keyof T)[]): Difference<T> {
  const old = new Map(before.map((r) => [r.id, r]))
  const now = new Set(after.map((r) => r.id))
  return {
    added: after.filter((r) => !old.has(r.id)),
    removed: before.filter((r) => !now.has(r.id)),
    changed: after.flatMap((r) => {
      const was = old.get(r.id)
      return was && fields.some((f) => canonical(was[f]) !== canonical(r[f])) ? [{ before: was, after: r }] : []
    }),
  }
}

/** Zet precies deze verschillen terug, en laat de rest met rust. */
export function restore<T extends Row>(col: Pick<Collection<T>, 'insert' | 'update' | 'remove'>, d: Difference<T>, fields: readonly (keyof T)[]) {
  if (d.added.length) col.remove(d.added.map((r) => r.id))
  for (const row of d.removed) col.insert(row)
  for (const { before } of d.changed) col.update(before.id, Object.fromEntries(fields.map((f) => [f, before[f]])) as Partial<T>)
}
