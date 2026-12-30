import { computed, onDeactivated, onUnmounted, reactive } from 'vue'
import { haptic } from '../lib/platform'
import type { ShoppingItem, useShopping } from './store'

const LINGER = 1300

/**
 * Afvinken zonder dat de lijst onder je vinger verspringt: het item is meteen afgevinkt,
 * maar blijft staan tot je even niets meer aantikt. Dan gaan ze samen naar het mandje.
 */
export function useTicking(shop: ReturnType<typeof useShopping>) {
  const lingering = reactive(new Set<string>())
  let timer: number | undefined

  function settle() {
    clearTimeout(timer)
    lingering.clear()
  }

  function toggle(item: ShoppingItem) {
    const checked = !item.checked
    haptic(checked ? 'success' : 'light')
    if (checked) lingering.add(item.id)
    else lingering.delete(item.id)
    clearTimeout(timer)
    timer = window.setTimeout(settle, LINGER)
    return shop.setChecked(item.id, checked)
  }

  onDeactivated(settle)
  onUnmounted(settle)

  return {
    toggle,
    /** Wat op de lijst zichtbaar is: open, plus net afgevinkt. */
    listed: computed(() => shop.items.value.filter((i) => !i.checked || lingering.has(i.id))),
    basket: computed(() => shop.checked.value.filter((i) => !lingering.has(i.id))),
  }
}
