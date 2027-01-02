import { randomUUID } from 'expo-crypto'
import { useEffect } from 'react'
import { getCollection } from '../lib/collection'
import { difference, restore } from '../lib/remote'
import { useSession } from '../lib/session'
import { createStore, useStore } from '../lib/store'
import { toastUndo } from '../lib/toast'
import { costFields, type Cost, type CostValues, type Period } from './model'
import { describeCosts } from './notice'

export type { Cost, CostValues, Period }

/** Per maand of per jaar; geldt voor alle schermen. */
export const period = createStore<Period>('month')

export function useCosts() {
  const { household } = useSession()
  const col = getCollection<Cost>('costs', household?.id ?? '')
  const costs = useStore(col.items)
  const loading = useStore(col.loading)
  const missing = useStore(col.missing)

  return {
    costs,
    loading,
    missing,
    refresh: col.refresh,
    onRemote: col.onRemote,
    /** Bewaart een nieuwe of bestaande post, met een weg terug. */
    save(values: CostValues, existing: Cost | null) {
      if (existing) {
        const before = Object.fromEntries(costFields.map((f) => [f, existing[f]])) as Partial<Cost>
        col.update(existing.id, values)
        toastUndo(`${values.name} is gewijzigd`, () => col.update(existing.id, before))
      } else {
        const id = randomUUID()
        void col.insert({ ...values, id })
        toastUndo(`${values.name} is toegevoegd`, () => col.remove(id))
      }
    },
    remove(cost: Cost) {
      col.remove(cost.id)
      toastUndo(`${cost.name} is verwijderd`, () => col.insert(cost))
    },
  }
}

/** Laat zien wat Claude, Thuis of een andere telefoon veranderde. */
export function useCostNotices() {
  const { household } = useSession()
  const hid = household?.id ?? ''
  useEffect(() => {
    const col = getCollection<Cost>('costs', hid)
    return col.onRemote((before, after) => {
      const changes = difference(before, after, costFields)
      const text = describeCosts(changes)
      if (text) toastUndo(text, () => restore(col, changes, costFields), 9000)
    })
  }, [hid])
}
