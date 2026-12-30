<script setup lang="ts">
import type { Recipe } from '@shared/recipes/store'
import DishImage from './DishImage.vue'
import { useLook } from './view'

const props = defineProps<{ recipe: Recipe }>()
const { style } = useLook(() => props.recipe)
</script>

<template>
  <RouterLink class="card" :style="style" :to="`/r/${recipe.id}`" data-recipe>
    <span class="title">{{ recipe.title }}</span>
    <span v-if="recipe.time_minutes" class="time num">{{ recipe.time_minutes }} min</span>
    <DishImage :recipe="recipe" lazy class="dish" />
  </RouterLink>
</template>

<style scoped>
.card {
  position: relative;
  height: 232px;
  padding: 14px 10px 14px 14px;
  border-radius: 26px;
  overflow: hidden;
  text-decoration: none;
}
.title {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-family: var(--title);
  font-size: 19px;
  line-height: 1.06;
  font-weight: 700;
  letter-spacing: -0.02em;
  hyphens: auto;
  hyphenate-limit-chars: 14 6 6;
}
.time {
  position: absolute;
  left: 14px;
  top: 80px;
  font-size: 14px;
  font-weight: 600;
}
.dish {
  position: absolute;
  left: calc(50% - 88px);
  top: 106px;
  width: 176px;
}
</style>
