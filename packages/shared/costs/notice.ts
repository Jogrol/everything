import type { Difference } from '../lib/remote'
import { exact, type Cost } from './model'

/** Zegt in gewone taal wat er buiten de app om veranderde. */
export function describeCosts({ added, removed, changed }: Difference<Cost>): string | null {
  const count = added.length + removed.length + changed.length
  if (!count) return null
  if (count > 1) return `${count} posten ${count === added.length ? 'toegevoegd' : count === removed.length ? 'verwijderd' : 'gewijzigd'}`
  if (added[0]) return `${added[0].name} is toegevoegd`
  if (removed[0]) return `${removed[0].name} is verwijderd`
  const { before, after } = changed[0]!
  return before.amount_cents !== after.amount_cents || before.period !== after.period
    ? `${after.name} staat nu op €\u00a0${exact(after.amount_cents)}${after.period === 'year' ? ' per jaar' : ''}`
    : `${after.name} is gewijzigd`
}
