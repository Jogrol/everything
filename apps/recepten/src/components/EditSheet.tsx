import { useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { Pill, Quiet, StepperRow } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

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
      footer={<Pill label="Bewaar" disabled={!title.trim()} onPress={save} />}
    >
      <View style={{ gap: 16, paddingTop: 8 }}>
        <Field label="Titel" value={title} onChangeText={setTitle} autoComplete="off" />
        <Field label="Notitie" value={notes} onChangeText={setNotes} placeholder="Bijvoorbeeld minder zout, dubbele saus" multiline />
        <Quiet label="Verwijder recept" ink={color.danger} onPress={onRemove} style={{ alignSelf: 'flex-start' }} />
      </View>
    </Sheet>
  )
}
