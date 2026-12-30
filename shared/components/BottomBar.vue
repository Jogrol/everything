<script setup lang="ts">
/** Links een hulpmiddel van deze app, midden de meest gebruikte actie, rechts de andere app. */
withDefaults(defineProps<{ fade?: string }>(), { fade: 'transparent' })
</script>

<template>
  <nav class="bar" :style="{ '--fade': fade }"><slot /></nav>
</template>

<style scoped>
.bar {
  position: absolute;
  inset: auto 0 0;
  z-index: 4;
  height: var(--bar);
  padding: 0 16px calc(6px + var(--safe-bottom));
  display: flex;
  align-items: center;
  gap: 10px;
  background: linear-gradient(transparent, var(--fade) 40%);
}
</style>
