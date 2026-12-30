import { openApp } from '@mini/shared/lib/apps'
import { haptic } from '@mini/shared/lib/platform'
import { toast } from '@mini/shared/lib/toast'
import { ingredientQuantity, listName } from '@mini/shared/recipes/model'
import type { Recipe } from '@mini/shared/recipes/store'
import { useShopping } from '@mini/shared/shopping/store'
import { CheckBox, Option, Pill, StepperRow } from '@mini/shared/ui/Buttons'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useState } from 'react'

/** Kies voor hoeveel personen en welke ingrediënten er op de boodschappenlijst gaan. */
export function ShopSheet({ open, onClose, recipe }: { open: boolean; onClose: () => void; recipe: Recipe }) {
  const shop = useShopping()
  const [servings, setServings] = useState(recipe.servings)
  const [picked, setPicked] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const factor = servings / recipe.servings

  useEffect(() => {
    if (!open) return
    setServings(recipe.servings)
    setPicked(recipe.ingredients.flatMap((i, n) => (i.pantry ? [] : [n])))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, recipe.id])

  async function submit() {
    setBusy(true)
    try {
      const entries = recipe.ingredients
        .filter((_, n) => picked.includes(n))
        .map((i) => ({ name: listName(i.name), quantity: ingredientQuantity(i, factor) }))
      const items = await shop.addMany(entries)
      haptic('success')
      onClose()
      toast(`${items.length} op de lijst gezet`, { label: 'Bekijk', run: () => openApp('boodschappen') }, 5000)
    } catch {
      toast('Op de lijst zetten lukte niet.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Wat moet er op de lijst?"
      top={<StepperRow label="Personen" value={servings} less={servings > 1} more={servings < 50} onStep={(by) => setServings(servings + by)} />}
      footer={
        <Pill
          icon="lijst"
          ink={color.ink}
          style={{ backgroundColor: color.boodschappen }}
          label={busy ? 'Bezig…' : picked.length ? `Zet ${picked.length} op de lijst` : 'Kies wat je nodig hebt'}
          disabled={busy || !picked.length}
          onPress={submit}
        />
      }
    >
      {recipe.ingredients.map((i, n) => {
        const checked = picked.includes(n)
        return (
          <Option
            key={n}
            label={i.name}
            sub={i.pantry ? 'Heb je meestal in huis' : undefined}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            left={<CheckBox checked={checked} fill={color.boodschappen} />}
            right={
              <Txt size={17} color="#55514B" num>
                {ingredientQuantity(i, factor)}
              </Txt>
            }
            onPress={() => setPicked(checked ? picked.filter((x) => x !== n) : [...picked, n])}
          />
        )
      })}
    </Sheet>
  )
}
