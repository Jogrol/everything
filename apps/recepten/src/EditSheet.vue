<script setup lang="ts">
import { reactive, watch } from 'vue'
import BottomSheet from '@shared/components/BottomSheet.vue'
import StepperRow from '@shared/components/StepperRow.vue'
import { useRecipes, type Recipe } from '@shared/recipes/store'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ recipe: Recipe }>()
const emit = defineEmits<{ remove: [] }>()

const recipes = useRecipes()
const form = reactive({ title: '', servings: 4, notes: '' })
watch(open, (now) => {
  if (now) Object.assign(form, { title: props.recipe.title, servings: props.recipe.servings, notes: props.recipe.notes ?? '' })
})

function save() {
  const title = form.title.trim()
  if (!title) return
  recipes.update(props.recipe.id, { title, servings: form.servings, notes: form.notes.trim() || null })
  open.value = false
}
</script>

<template>
  <BottomSheet v-model:open="open" title="Bewerk recept">
    <template #top>
      <StepperRow label="Voor personen" :value="form.servings" :less="form.servings > 1" :more="form.servings < 50" @step="form.servings += $event" />
    </template>
    <form id="recept" @submit.prevent="save">
      <label class="label">Titel<input v-model="form.title" class="field" required autocomplete="off" /></label>
      <label class="label">Notitie<textarea v-model="form.notes" class="field" rows="3" placeholder="Bijvoorbeeld minder zout, dubbele saus" /></label>
      <button type="button" class="quiet danger" @click="emit('remove')">Verwijder recept</button>
    </form>
    <template #footer>
      <button class="pill block" form="recept" :disabled="!form.title.trim()">Bewaar</button>
    </template>
  </BottomSheet>
</template>

<style scoped>
form {
  display: grid;
  gap: 16px;
  padding-top: 8px;
}
.danger {
  justify-self: start;
  color: var(--danger);
}
</style>
