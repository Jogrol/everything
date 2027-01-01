import { session } from '@mini/shared/lib/session'
import { feedWidgets } from '@mini/shared/lib/feedWidgets'
import { widget } from '@mini/shared/lib/widget'
import { orderedCategories } from '@mini/shared/shopping/categories'
import type { ShoppingItem } from '@mini/shared/shopping/model'
import { color } from '@mini/shared/ui/theme'

const look = { naam: 'Boodschappen', open: 'boodschappen:///', kleur: color.boodschappen, inkt: color.ink, icon: require('../assets/icon.png') as number }
const list = widget('BoodschappenLijst', 'lijst', look)
const strip = widget('BoodschappenRegel', 'strook', look)

/** Op volgorde van de winkel, net als in de app. */
function toGet(rows: ShoppingItem[]) {
  const order = orderedCategories(session.get().household?.category_order).map((c) => c.id as string)
  const place = (i: ShoppingItem) => (order.includes(i.category) ? order.indexOf(i.category) : order.length)
  return rows.filter((i) => !i.checked).sort((a, b) => place(a) - place(b))
}

feedWidgets<ShoppingItem>({
  table: 'shopping_items',
  async draw(rows) {
    const open = toGet(rows)
    await strip.show({
      boven: open.length ? `Nog ${open.length} te halen` : 'Alles gehaald',
      onder: open.length
        ? open
            .slice(0, 3)
            .map((i, n) => (n ? i.name.toLowerCase() : i.name))
            .join(', ')
        : 'Boodschappen',
      plus: { open: 'boodschappen:///?start=toevoegen', label: 'Boodschap erbij' },
    })
  },
  list: {
    widget: list,
    state(rows, show) {
      const open = toGet(rows)
      const kept = show.flatMap((id) => rows.find((i) => i.id === id) ?? [])
      const shown = [...kept, ...open.filter((i) => !show.includes(i.id))].slice(0, 3)
      return { titel: 'Te halen', aantal: open.length, leeg: 'Alles gehaald', rijen: shown.map((i) => ({ id: i.id, t: i.name, af: i.checked })) }
    },
    isDone: (i) => i.checked,
    setDone: (checked) => ({ checked, checked_at: checked ? new Date().toISOString() : null }),
  },
})
