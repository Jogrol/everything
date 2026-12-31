import { useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { Pill, Remove, StepperRow } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { useEffect, useState } from 'react'

export function EditSheet({ open, onClose, recipe, onRemove }: { open: boolean; onClose: () => void; recipe: Recipe; onRemove: () => void }) {
  const { update } = useRecipes()
  const [title, setTitle] = useState('')
  const [servings, setServings] = useState(4)
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!open) return
    setTitle(recipe.title)
    setServings(recipe.servings)
    setNotes(recipe.notes ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function save() {
    onClose()
    update(recipe.id, { title: title.trim(), servings, notes: notes.trim() || null })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Bewerk recept"
      top={<StepperRow label="Voor personen" value={servings} less={servings > 1} more={servings < 50} onStep={(by) => setServings(servings + by)} />}
      footer={
        <>
          <Remove label="Verwijder recept" onPress={onRemove} />
          <Pill label="Bewaar" icon="vink" disabled={!title.trim()} onPress={save} />
        </>
      }
    >
      <Field label="Titel" value={title} onChangeText={setTitle} autoComplete="off" />
      <Field label="Notitie" value={notes} onChangeText={setNotes} placeholder="Bijvoorbeeld minder zout, dubbele saus" multiline />
    </Sheet>
  )
}
