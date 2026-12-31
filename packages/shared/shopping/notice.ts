import type { Difference } from '../lib/remote'
import type { ShoppingItem } from './model'

export const itemFields = ['name', 'quantity', 'checked', 'checked_at'] as const satisfies readonly (keyof ShoppingItem)[]

/**
 * Alleen wat de open lijst verandert: erbij, eraf of anders. Afvinken en het mandje legen
 * horen bij het winkelen zelf en krijgen geen melding.
 */
export function relevantItems({ added, removed, changed }: Difference<ShoppingItem>): Difference<ShoppingItem> {
  return {
    added: added.filter((i) => !i.checked),
    removed: removed.filter((i) => !i.checked),
    changed: changed.filter(({ before, after }) => !after.checked && (before.checked || before.name !== after.name || before.quantity !== after.quantity)),
  }
}

/** Zegt in gewone taal wat er buiten de app om op de lijst veranderde. */
export function describeItems({ added, removed, changed }: Difference<ShoppingItem>): string | null {
  const back = changed.filter((c) => c.before.checked).map((c) => c.after)
  const edited = changed.length - back.length
  const more = [...added, ...back]
  if (more.length && !removed.length && !edited) {
    const names = more.map((i) => i.name)
    if (names.length === 1) return `${names[0]} staat erbij`
    return names.length === 2 ? `${names[0]} en ${names[1]} staan erbij` : `${names.length} boodschappen staan erbij`
  }
  if (removed.length && !more.length && !edited) {
    return removed.length === 1 ? `${removed[0]!.name} is van de lijst gehaald` : `${removed.length} boodschappen zijn van de lijst gehaald`
  }
  if (edited === 1 && !more.length && !removed.length) {
    const { after } = changed[0]!
    return `${after.name} is gewijzigd${after.quantity ? ` naar ${after.quantity}` : ''}`
  }
  return more.length + removed.length + edited ? 'De lijst is bijgewerkt' : null
}
