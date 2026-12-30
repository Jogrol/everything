<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomSheet from '@shared/components/BottomSheet.vue'
import { haptic } from '@shared/lib/platform'
import { useSession } from '@shared/lib/session'
import { toast } from '@shared/lib/toast'
import { orderedCategories } from '@shared/shopping/categories'

/** De looproute door de winkel: sleep de afdelingen in de goede volgorde. */
const open = defineModel<boolean>('open', { required: true })
const { state, setCategoryOrder } = useSession()

const ROW = 54
const list = ref<{ id: string; title: string }[]>([])
const dragged = ref<string | null>(null)
const offset = ref(0)
let startY = 0

watch(open, (now) => {
  if (now) list.value = orderedCategories(state.household?.category_order).map(({ id, title }) => ({ id, title }))
})

function shift(from: number, to: number) {
  const next = [...list.value]
  next.splice(to, 0, ...next.splice(from, 1))
  list.value = next
  haptic()
}
async function save() {
  try {
    await setCategoryOrder(list.value.map((c) => c.id))
  } catch {
    toast('De volgorde is niet opgeslagen.')
  }
}

function down(e: PointerEvent, id: string) {
  dragged.value = id
  startY = e.clientY
  offset.value = 0
  // Op window: de regel zelf verhuist in de DOM tijdens het slepen
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}
function release() {
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', up)
  window.removeEventListener('pointercancel', up)
}
onUnmounted(release)
function move(e: PointerEvent) {
  if (!dragged.value) return
  offset.value = e.clientY - startY
  const from = list.value.findIndex((c) => c.id === dragged.value)
  const to = Math.max(0, Math.min(list.value.length - 1, from + Math.round(offset.value / ROW)))
  if (to === from) return
  shift(from, to)
  startY += (to - from) * ROW
  offset.value = e.clientY - startY
}
function up() {
  release()
  if (!dragged.value) return
  dragged.value = null
  offset.value = 0
  save()
}
function key(e: KeyboardEvent, i: number) {
  const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1
  if (to < 0 || to >= list.value.length) return
  e.preventDefault()
  shift(i, to)
  save()
}
</script>

<template>
  <BottomSheet v-model:open="open" title="Jouw looproute">
    <div
      v-for="(c, i) in list"
      :key="c.id"
      class="option"
      :class="{ dragged: dragged === c.id }"
      :style="dragged === c.id ? { transform: `translateY(${offset}px)` } : undefined"
      data-category
    >
      <span class="grow">{{ c.title }}</span>
      <button
        :aria-label="`Verplaats ${c.title}`"
        @pointerdown="down($event, c.id)"
        @keydown="key($event, i)"
      >
        <AppIcon name="greep" />
      </button>
    </div>
  </BottomSheet>
</template>

<style scoped>
.option {
  height: 54px;
  padding: 0 0 0 4px;
  background: #fff;
}
.dragged {
  position: relative;
  z-index: 1;
  border-radius: 16px;
  box-shadow: 0 8px 24px -8px #0005;
}
button {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  touch-action: none;
}
</style>
