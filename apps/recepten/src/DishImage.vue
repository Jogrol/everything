<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { artFor, dishUrl } from '@shared/recipes/art'
import type { Recipe } from '@shared/recipes/store'

/** De foto van het recept, rond uitgesneden als een bord. Zonder (werkende) foto een tekening. */
const props = defineProps<{ recipe: Recipe; lazy?: boolean }>()
const broken = ref(false)
watch(() => props.recipe.image_url, () => (broken.value = false))
const photo = computed(() => (broken.value ? null : props.recipe.image_url))
</script>

<template>
  <img
    v-if="photo"
    class="photo"
    :src="photo"
    alt=""
    :loading="lazy ? 'lazy' : 'eager'"
    draggable="false"
    referrerpolicy="no-referrer"
    @error="broken = true"
  />
  <img v-else :src="dishUrl(artFor(recipe).dish)" alt="" draggable="false" />
</template>

<style scoped>
img {
  display: block;
  aspect-ratio: 1;
}
.photo {
  object-fit: cover;
  border-radius: 50%;
}
</style>
