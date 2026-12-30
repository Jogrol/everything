import { useEffect, useRef, useState } from 'react'
import { haptic } from '../lib/platform'
import type { ShoppingItem } from './model'
import type { Shopping } from './store'

const LINGER = 1300

/**
 * Afvinken zonder dat de lijst onder je vinger verspringt: het item is meteen afgevinkt,
 * maar blijft staan tot je even niets meer aantikt. Dan gaan ze samen naar het mandje.
 */
export function useTicking(shop: Shopping) {
  const [lingering, setLingering] = useState<ReadonlySet<string>>(new Set())
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  function toggle(item: ShoppingItem) {
    const checked = !item.checked
    haptic(checked ? 'success' : 'light')
    setLingering((now) => {
      const next = new Set(now)
      if (checked) next.add(item.id)
      else next.delete(item.id)
      return next
    })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setLingering(new Set()), LINGER)
    shop.setChecked(item.id, checked)
  }

  return {
    toggle,
    /** Wat op de lijst zichtbaar is: open, plus net afgevinkt. */
    listed: shop.items.filter((i) => !i.checked || lingering.has(i.id)),
    basket: shop.checked.filter((i) => !lingering.has(i.id)),
  }
}
