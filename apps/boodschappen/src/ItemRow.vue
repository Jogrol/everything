<script setup lang="ts">
import { onUnmounted } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import type { ShoppingItem } from '@shared/shopping/store'

/** Tik = afvinken, lang indrukken = menu. */
defineProps<{ item: ShoppingItem }>()
const emit = defineEmits<{ toggle: []; hold: [] }>()

let timer: number | undefined
let held = false
let from = { x: 0, y: 0 }

const stop = () => clearTimeout(timer)
function press(e: PointerEvent) {
  held = false
  from = { x: e.clientX, y: e.clientY }
  stop()
  timer = window.setTimeout(hold, 450)
}
function hold() {
  stop()
  held = true
  emit('hold')
}
function move(e: PointerEvent) {
  if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) stop()
}
function click() {
  if (held) held = false
  else emit('toggle')
}
onUnmounted(stop)
</script>

<template>
  <button
    class="item"
    role="checkbox"
    :aria-checked="item.checked"
    @click="click"
    @pointerdown="press"
    @pointermove="move"
    @pointerup="stop"
    @pointercancel="stop"
    @contextmenu.prevent="held || hold()"
  >
    <span class="box"><AppIcon v-if="item.checked" name="vink" :size="18" :stroke="3.2" /></span>
    <span class="grow name">{{ item.name }}<span v-if="item.not_at_jumbo" class="note">niet bij Jumbo</span></span>
    <span v-if="item.quantity" class="num">{{ item.quantity }}</span>
  </button>
</template>

<style scoped>
.item {
  width: 100%;
  min-height: 56px;
  padding: 6px 0;
  border-top: 1.5px solid #1b1a1726;
  display: flex;
  align-items: center;
  gap: 14px;
  text-align: left;
  font-size: 19px;
  line-height: 1.25;
  font-weight: 550;
  user-select: none;
  -webkit-touch-callout: none;
}
.box {
  color: var(--boodschappen);
}
[aria-checked='true'] .box {
  background: var(--ink);
}
[aria-checked='true'] .name {
  text-decoration: line-through;
  text-decoration-thickness: 2px;
}
.note {
  display: block;
  font-size: 14px;
  font-weight: 500;
}
.num {
  font-size: 17px;
  font-weight: 500;
}
</style>
