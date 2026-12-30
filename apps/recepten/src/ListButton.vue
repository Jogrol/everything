<script setup lang="ts">
import AppIcon from '@shared/components/AppIcon.vue'
import { useShopping } from '@shared/shopping/store'

/** Naar de andere app, met hoeveel er nog op de lijst staat. */
const { open } = useShopping()
</script>

<template>
  <a class="round" href="/boodschappen/" :aria-label="`Open Boodschappen, ${open.length} te halen`">
    <AppIcon name="lijst" :size="26" />
    <span v-if="open.length" class="count num">{{ open.length }}</span>
  </a>
</template>

<style scoped>
.round {
  background: var(--boodschappen);
}
.count {
  position: absolute;
  right: -3px;
  top: -3px;
  min-width: 24px;
  padding: 0 6px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  font-size: 13px;
  line-height: 24px;
  font-weight: 700;
  text-align: center;
}
</style>
