<script setup lang="ts">
import AppGate from '@shared/components/AppGate.vue'
</script>

<template>
  <AppGate name="Recepten">
    <RouterView v-slot="{ Component, route }">
      <Transition :name="route.path.startsWith('/r/') ? 'up' : 'plain'">
        <component :is="Component" :key="route.path" />
      </Transition>
    </RouterView>
  </AppGate>
</template>

<style>
:root {
  --gate-ground: #f4f1f0;
  --gate-card: var(--recepten);
  --gate-ink: #fff;
}
/* Een recept schuift over de kaarten heen; terug gaat het meteen */
.up-enter-active {
  position: absolute !important;
  inset: 0;
  z-index: 10;
  transition: transform 0.34s var(--ease);
}
.up-enter-from {
  transform: translateY(100%);
}
.up-leave-active {
  transition: opacity 0.34s;
}
.plain-leave-active {
  display: none;
}
</style>
