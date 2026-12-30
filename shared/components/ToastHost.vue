<script setup lang="ts">
import { dismissToast, toasts } from '../lib/toast'
</script>

<template>
  <div class="host" role="status">
    <TransitionGroup name="toast">
      <div v-for="t in toasts.slice(-1)" :key="t.id" class="toast">
        <span class="grow">{{ t.text }}</span>
        <button v-if="t.action" @click="(t.action.run(), dismissToast(t.id))">{{ t.action.label }}</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.host {
  position: fixed;
  inset: auto 0 calc(var(--bar) + 6px);
  z-index: 45;
  max-width: 480px;
  margin: 0 auto;
  padding: 0 16px;
  pointer-events: none;
}
.toast {
  min-height: 60px;
  padding: 6px 6px 6px 22px;
  border-radius: 30px;
  background: var(--toast, var(--boodschappen));
  box-shadow: 0 12px 30px -12px #0008;
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 600;
  pointer-events: auto;
}
button {
  height: 48px;
  padding: 0 20px;
  border-radius: 24px;
  background: var(--ink);
  color: #fff;
}
.toast-enter-active,
.toast-leave-active {
  transition: transform 0.3s var(--ease), opacity 0.2s;
}
.toast-leave-active {
  position: absolute;
  inset: auto 16px 0;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(20px);
}
</style>
