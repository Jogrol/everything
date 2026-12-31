import { haptic } from '@mini/shared/lib/platform'
import { stepQuantity } from '@mini/shared/shopping/categories'
import type { Shopping, ShoppingItem } from '@mini/shared/shopping/store'
import { Group, Option, Pill, StepperRow } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useState } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  item: ShoppingItem | null
  shop: Shopping
  onRemove: (item: ShoppingItem) => void
}

/** Alles wat je met één boodschap kunt doen, na lang indrukken. */
export function ItemSheet({ open, onClose, item: current, shop, onRemove }: Props) {
  // Blijft staan terwijl het paneel dichtgaat, ook als de boodschap al weg is
  const [item, setItem] = useState(current)
  if (current && current !== item) setItem(current)

  const [view, setView] = useState<'menu' | 'category' | 'edit'>('menu')
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('')
  useEffect(() => {
    if (open) setView('menu')
  }, [open])

  if (!item) return null
  const less = stepQuantity(item.quantity, -1)
  const more = stepQuantity(item.quantity, 1)

  function step(by: 1 | -1) {
    const next = by > 0 ? more : less
    if (!next) return
    haptic()
    shop.update(item!.id, { quantity: next === '1' ? null : next })
  }
  /** Eerst dicht, dan pas de wijziging. */
  const finish = (change: () => void) => () => {
    onClose()
    change()
  }
  function edit() {
    setName(item!.name)
    setQuantity(item!.quantity ?? '')
    setView('edit')
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={view === 'category' ? 'Welke afdeling?' : view === 'edit' ? 'Bewerk' : item.name}
      top={view === 'menu' && (less || more) ? <StepperRow label="Aantal" value={item.quantity ?? '1'} less={!!less} more={!!more} onStep={step} /> : null}
      footer={
        view === 'edit' ? (
          <Pill
            label="Bewaar"
            icon="vink"
            disabled={!name.trim()}
            onPress={finish(() => shop.update(item.id, { name: name.trim(), quantity: quantity.trim() || null }))}
          />
        ) : null
      }
    >
      {view === 'menu' && (
        <Group>
          <Option label="Andere afdeling" icon="door" onPress={() => setView('category')} />
          <Option
            label={item.not_at_jumbo ? 'Wel bij Jumbo' : 'Niet bij Jumbo'}
            icon="kar"
            onPress={finish(() => shop.update(item.id, { not_at_jumbo: !item.not_at_jumbo }))}
          />
          <Option label="Bewerk" icon="pen" onPress={edit} />
          <Option label="Verwijder" icon="prul" ink={color.danger} onPress={finish(() => onRemove(item))} />
        </Group>
      )}
      {view === 'category' && (
        <Group>
          {shop.order.map((c) => (
          <Option
            key={c.id}
            label={c.title}
            icon={item.category === c.id ? 'vink' : undefined}
            accessibilityState={{ selected: item.category === c.id }}
            onPress={finish(() => {
              if (item.category !== c.id) shop.setCategory(item, c.id)
            })}
          />
          ))}
        </Group>
      )}
      {view === 'edit' && (
        <>
          <Field label="Naam" value={name} onChangeText={setName} autoComplete="off" />
          <Field label="Hoeveelheid" value={quantity} onChangeText={setQuantity} placeholder="Bijvoorbeeld 500 g" autoComplete="off" />
        </>
      )}
    </Sheet>
  )
}
