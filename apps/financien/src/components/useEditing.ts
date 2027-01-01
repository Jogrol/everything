import type { CategoryId, Cost } from '@mini/shared/costs/model'
import { dismissToast } from '@mini/shared/lib/toast'
import { useViewing } from '@mini/shared/lib/viewing'
import { useState } from 'react'
import type { Editing } from './CostSheet'

/** Het paneel van een scherm, en wat Claude mag weten: een open post, of anders het scherm zelf. De inhoud blijft staan terwijl het dichtschuift. */
export function useEditing(screen: string) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const [open, setOpen] = useState(false)
  const cost = open && editing && 'cost' in editing ? editing.cost : null
  useViewing(cost ? 'post' : screen, cost?.id)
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
