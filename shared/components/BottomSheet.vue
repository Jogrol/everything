<script setup lang="ts">
import { onUnmounted, ref, useId, watch } from 'vue'
import { useBack } from '../lib/back'
import { settle } from '../lib/detents'
import { useKeyboard } from '../lib/keyboard'

/** Paneel van onderen: sluit met de terugknop, een tik ernaast of door het omlaag te vegen. */
const open = defineModel<boolean>('open', { required: true })
defineProps<{ title: string }>()

const id = useId()
const sheet = ref<HTMLElement>()
const offset = ref(0)
const dragging = ref(false)
const keyboard = useKeyboard(() => open.value)
const close = () => (open.value = false)
useBack(() => open.value, close)

let opener: HTMLElement | null = null
watch(open, (now) => {
  if (now) {
    offset.value = 0
    opener = document.activeElement as HTMLElement | null
  } else opener?.focus({ preventScroll: true })
})
onUnmounted(() => (opener = null))

let startY: number | null = null
let last = { y: 0, t: 0 }
let velocity = 0

function down(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  startY = e.clientY
  last = { y: e.clientY, t: e.timeStamp }
  velocity = 0
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (startY === null) return
  const dy = e.clientY - startY
  if (!dragging.value && Math.abs(dy) < 6) return
  dragging.value = true
  velocity = 0.6 * velocity + (0.4 * (e.clientY - last.y)) / Math.max(1, e.timeStamp - last.t)
  last = { y: e.clientY, t: e.timeStamp }
  offset.value = dy < 0 ? dy / 6 : dy
}
function up(e: PointerEvent) {
  startY = null
  if (!dragging.value) return
  dragging.value = false
  if (e.timeStamp - last.t > 80) velocity = 0
  const full = sheet.value?.offsetHeight ?? 0
  if (settle(offset.value, velocity, [0, full]) === full) close()
  else offset.value = 0
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="backdrop" @click="close" />
    </Transition>
    <Transition name="sheet">
      <section
        v-if="open"
        ref="sheet"
        class="sheet"
        :class="{ dragging }"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="id"
        :style="{ transform: `translate3d(0, ${offset}px, 0)`, bottom: `${keyboard}px`, '--keyboard': `${keyboard}px` }"
      >
        <header @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
          <h2 :id="id">{{ title }}</h2>
        </header>
        <slot name="top" />
        <div class="body scroll"><slot /></div>
        <footer v-if="$slots.footer"><slot name="footer" /></footer>
      </section>
    </Transition>
  </Teleport>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: #1b1a1773;
  touch-action: none;
}
.sheet {
  position: fixed;
  inset: auto 0 0;
  z-index: 51;
  max-width: 480px;
  max-height: calc(100dvh - var(--safe-top) - 40px - var(--keyboard, 0px));
  margin: 0 auto;
  padding-bottom: calc(var(--safe-bottom) + 18px);
  display: flex;
  flex-direction: column;
  border-radius: 34px 34px 0 0;
  background: #fff;
  transition: transform 0.38s var(--ease);
}
.sheet.dragging {
  transition: none;
}
header {
  flex: none;
  padding: 26px 24px 14px;
  touch-action: none;
}
h2 {
  font-size: 30px;
  overflow-wrap: anywhere;
}
.body {
  flex: 0 1 auto;
  min-height: 0;
  padding: 0 20px;
}
footer {
  flex: none;
  padding: 14px 20px 0;
}
.sheet-enter-from,
.sheet-leave-to {
  transform: translate3d(0, 100%, 0) !important;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
