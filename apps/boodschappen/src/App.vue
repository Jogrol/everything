<script setup lang="ts">
import AppGate from '@shared/components/AppGate.vue'
import ListPage from './ListPage.vue'
</script>

<template>
  <AppGate name="Boodschappen"><ListPage /></AppGate>
</template>

<style>
:root {
  --gate-ground: #fff4cc;
  --gate-card: var(--boodschappen);
  --gate-ink: var(--ink);
  --toast: #fff;
}
</style>
