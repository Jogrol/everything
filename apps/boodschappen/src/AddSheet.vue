<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomSheet from '@shared/components/BottomSheet.vue'
import { haptic } from '@shared/lib/platform'
import { useShopping } from '@shared/shopping/store'

const open = defineModel<boolean>('open', { required: true })
const shop = useShopping()
const text = ref('')
const field = ref<HTMLInputElement>()
const matches = computed(() => (text.value.trim().length >= 2 ? shop.autofill(text.value) : []))
const suggestions = computed(() => (text.value.trim() ? [] : shop.suggestions()))

watch(open, async (now) => {
  if (!now) return
  text.value = ''
  await nextTick()
  field.value?.focus({ preventScroll: true })
})

async function add(value = text.value) {
  if (!value.trim()) return
  text.value = ''
  haptic()
  field.value?.focus({ preventScroll: true })
  await shop.addFromText(value)
}
</script>

<template>
  <BottomSheet v-model:open="open" title="Wat hebben we nodig?">
    <div v-if="suggestions.length" class="chips">
      <button v-for="s in suggestions" :key="s" @pointerdown.prevent @click="add(s)">
        <AppIcon name="plus" :size="17" :stroke="2.6" />{{ s }}
      </button>
    </div>
    <button v-for="m in matches" :key="m.name" class="option" data-match @pointerdown.prevent @click="add(m.name)">
      <img v-if="m.product?.image" :src="m.product.image" alt="" />
      <span class="grow">{{ m.name }}<span v-if="m.product" class="sub">{{ m.product.title }}</span></span>
      <AppIcon name="plus" :size="20" :stroke="2.4" />
    </button>

    <template #footer>
      <form @submit.prevent="add()">
        <input
          ref="field"
          v-model="text"
          placeholder="2 melk of kipfilet 500 g"
          aria-label="Boodschap toevoegen"
          enterkeyhint="done"
          autocomplete="off"
          autocapitalize="sentences"
        />
        <button aria-label="Zet op de lijst" :disabled="!text.trim()" @pointerdown.prevent><AppIcon name="vink" :size="22" :stroke="2.6" /></button>
      </form>
    </template>
  </BottomSheet>
</template>

<style scoped>
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chips button {
  height: 46px;
  padding: 0 17px 0 13px;
  border-radius: 23px;
  background: #fff0b8;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
img {
  width: 36px;
  height: 36px;
  object-fit: contain;
}
form {
  height: 60px;
  padding: 0 6px 0 20px;
  border-radius: 30px;
  background: var(--field);
  display: flex;
  align-items: center;
  gap: 8px;
}
form:focus-within {
  box-shadow: inset 0 0 0 2.5px var(--ink);
}
input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  background: none;
  font-size: 18px;
}
input::placeholder {
  color: var(--soft);
}
form button {
  flex: none;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--ink);
  color: #fff;
  display: grid;
  place-items: center;
}
form button:disabled {
  opacity: 0.35;
}
</style>
