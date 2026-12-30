<script setup lang="ts">
import AppIcon from './AppIcon.vue'

defineProps<{ label: string; value: string | number; less: boolean; more: boolean }>()
const emit = defineEmits<{ step: [1 | -1] }>()
</script>

<template>
  <div class="stepper">
    <span class="grow">{{ label }}</span>
    <button aria-label="Minder" :disabled="!less" @click="emit('step', -1)"><AppIcon name="min" :size="20" :stroke="2.4" /></button>
    <b class="num" aria-live="polite">{{ value }}</b>
    <button aria-label="Meer" :disabled="!more" @click="emit('step', 1)"><AppIcon name="plus" :size="20" :stroke="2.4" /></button>
  </div>
</template>

<style scoped>
.stepper {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 16px 8px;
  padding: 6px 6px 6px 20px;
  border-radius: 30px;
  background: var(--field);
  font-size: 17px;
}
button {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #fff;
  display: grid;
  place-items: center;
}
button:disabled {
  opacity: 0.4;
}
b {
  min-width: 48px;
  text-align: center;
  font-size: 19px;
}
</style>
