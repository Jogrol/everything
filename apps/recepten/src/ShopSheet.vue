<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomSheet from '@shared/components/BottomSheet.vue'
import StepperRow from '@shared/components/StepperRow.vue'
import { haptic } from '@shared/lib/platform'
import { toast } from '@shared/lib/toast'
import { ingredientQuantity, listName } from '@shared/recipes/model'
import type { Recipe } from '@shared/recipes/store'
import { useShopping } from '@shared/shopping/store'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ recipe: Recipe }>()
const shop = useShopping()

const servings = ref(4)
const picked = ref<number[]>([])
const busy = ref(false)
const factor = computed(() => servings.value / props.recipe.servings)

watch(open, (now) => {
  if (!now) return
  servings.value = props.recipe.servings
  picked.value = props.recipe.ingredients.flatMap((i, n) => (i.pantry ? [] : [n]))
})

function toggle(n: number) {
  picked.value = picked.value.includes(n) ? picked.value.filter((x) => x !== n) : [...picked.value, n]
}

async function submit() {
  busy.value = true
  try {
    const entries = props.recipe.ingredients
      .filter((_, n) => picked.value.includes(n))
      .map((i) => ({ name: listName(i.name), quantity: ingredientQuantity(i, factor.value) }))
    const items = await shop.addMany(entries)
    haptic('success')
    open.value = false
    toast(`${items.length} op de lijst gezet`, { label: 'Bekijk', run: () => location.assign('/boodschappen/') }, 5000)
  } catch {
    toast('Op de lijst zetten lukte niet.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BottomSheet v-model:open="open" title="Wat moet er op de lijst?">
    <template #top>
      <StepperRow label="Personen" :value="servings" :less="servings > 1" :more="servings < 50" @step="servings += $event" />
    </template>

    <button v-for="(i, n) in recipe.ingredients" :key="n" class="option" role="checkbox" :aria-checked="picked.includes(n)" @click="toggle(n)">
      <span class="box"><AppIcon v-if="picked.includes(n)" name="vink" :size="18" :stroke="3.2" /></span>
      <span class="grow">{{ i.name }}<span v-if="i.pantry" class="sub">Heb je meestal in huis</span></span>
      <span class="num amount">{{ ingredientQuantity(i, factor) }}</span>
    </button>

    <template #footer>
      <button class="pill block submit" :disabled="busy || !picked.length" @click="submit">
        <AppIcon name="lijst" :size="23" :stroke="2.3" />{{ busy ? 'Bezig…' : picked.length ? `Zet ${picked.length} op de lijst` : 'Kies wat je nodig hebt' }}
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
[aria-checked='true'] .box {
  background: var(--boodschappen);
}
.amount {
  color: #55514b;
}
.submit {
  background: var(--boodschappen);
  color: var(--ink);
}
</style>
