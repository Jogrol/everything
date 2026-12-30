<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomSheet from '@shared/components/BottomSheet.vue'
import StepperRow from '@shared/components/StepperRow.vue'
import { haptic } from '@shared/lib/platform'
import { stepQuantity, type CategoryId } from '@shared/shopping/categories'
import { useShopping, type ShoppingItem } from '@shared/shopping/store'

/** Alles wat je met één boodschap kunt doen, na lang indrukken. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ item: ShoppingItem | null }>()
const emit = defineEmits<{ remove: [ShoppingItem] }>()

const shop = useShopping()
const view = ref<'menu' | 'category' | 'edit'>('menu')
const form = reactive({ name: '', quantity: '' })
watch(open, (now) => now && (view.value = 'menu'))
// Op de andere telefoon verwijderd: dan is er niets meer om te bewerken
watch(() => props.item, (item) => !item && (open.value = false))

const less = computed(() => stepQuantity(props.item?.quantity ?? null, -1))
const more = computed(() => stepQuantity(props.item?.quantity ?? null, 1))
const title = computed(() => (view.value === 'category' ? 'Welke afdeling?' : view.value === 'edit' ? 'Bewerk' : (props.item?.name ?? '')))

function step(direction: 1 | -1) {
  const quantity = direction > 0 ? more.value : less.value
  if (!props.item || !quantity) return
  haptic()
  shop.update(props.item.id, { quantity: quantity === '1' ? null : quantity })
}
function choose(category: CategoryId) {
  if (props.item && props.item.category !== category) shop.setCategory(props.item, category)
  open.value = false
}
function toggleJumbo() {
  if (props.item) shop.update(props.item.id, { not_at_jumbo: !props.item.not_at_jumbo })
  open.value = false
}
function edit() {
  Object.assign(form, { name: props.item?.name ?? '', quantity: props.item?.quantity ?? '' })
  view.value = 'edit'
}
function save() {
  const name = form.name.trim()
  if (!props.item || !name) return
  shop.update(props.item.id, { name, quantity: form.quantity.trim() || null })
  open.value = false
}
function remove() {
  const item = props.item
  open.value = false
  if (item) emit('remove', item)
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="title">
    <template v-if="view === 'menu' && (less || more)" #top>
      <StepperRow label="Aantal" :value="item?.quantity ?? '1'" :less="!!less" :more="!!more" @step="step" />
    </template>

    <template v-if="view === 'menu'">
      <button class="option" @click="view = 'category'"><span class="grow">Andere afdeling</span><AppIcon name="door" :size="20" /></button>
      <button class="option" @click="toggleJumbo">
        <span class="grow">{{ item?.not_at_jumbo ? 'Wel bij Jumbo' : 'Niet bij Jumbo' }}</span><AppIcon name="kar" :size="20" />
      </button>
      <button class="option" @click="edit"><span class="grow">Bewerk</span><AppIcon name="pen" :size="20" /></button>
      <button class="option danger" @click="remove"><span class="grow">Verwijder</span><AppIcon name="prul" :size="20" /></button>
    </template>

    <template v-else-if="view === 'category'">
      <button v-for="c in shop.order.value" :key="c.id" class="option" :aria-pressed="item?.category === c.id" @click="choose(c.id)">
        <span class="grow">{{ c.title }}</span><AppIcon v-if="item?.category === c.id" name="vink" :size="20" :stroke="2.6" />
      </button>
    </template>

    <form v-else id="bewerk" @submit.prevent="save">
      <label class="label">Naam<input v-model="form.name" class="field" required autocomplete="off" /></label>
      <label class="label">Hoeveelheid<input v-model="form.quantity" class="field" placeholder="Bijvoorbeeld 500 g" autocomplete="off" /></label>
    </form>

    <template v-if="view === 'edit'" #footer>
      <button class="pill block" form="bewerk" :disabled="!form.name.trim()">Bewaar</button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.option:last-child {
  border: 0;
}
.danger {
  color: var(--danger);
}
form {
  display: grid;
  gap: 16px;
}
</style>
