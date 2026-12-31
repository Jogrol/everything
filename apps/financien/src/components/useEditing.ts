import type { CategoryId, Cost } from '@mini/shared/costs/model'
import { dismissToast } from '@mini/shared/lib/toast'
import { useState } from 'react'
import type { Editing } from './CostSheet'

/** Het paneel van een scherm. De inhoud blijft staan terwijl het dichtschuift. */
export function useEditing() {
  const [editing, setEditing] = useState<Editing | null>(null)
  const [open, setOpen] = useState(false)
  const show = (what: Editing) => {
    dismissToast()
    setEditing(what)
    setOpen(true)
  }
  return {
    sheet: { open, editing, onClose: () => setOpen(false) },
    edit: (cost: Cost) => show({ cost }),
    add: (category: CategoryId = 'overig') => show({ category }),
  }
}
