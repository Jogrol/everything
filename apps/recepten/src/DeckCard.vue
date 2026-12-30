<script setup lang="ts">
import AppIcon from '@shared/components/AppIcon.vue'
import type { Recipe } from '@shared/recipes/store'
import DishImage from './DishImage.vue'
import { titleSize, useLook } from './view'

const props = defineProps<{ recipe: Recipe; lazy: boolean }>()
const { kind, style } = useLook(() => props.recipe)
</script>

<template>
  <RouterLink class="card" :style="style" :to="`/r/${recipe.id}`" draggable="false">
    <DishImage :recipe="recipe" :lazy="lazy" class="dish" />
    <span class="facts">
      <span>{{ kind }}</span>
      <span v-if="recipe.time_minutes" class="time num"><AppIcon name="klok" :size="18" />{{ recipe.time_minutes }} min</span>
    </span>
    <span class="title" :style="{ fontSize: titleSize(recipe.title, 50) }">{{ recipe.title }}</span>
  </RouterLink>
</template>

<style scoped>
.card {
  position: relative;
  flex: none;
  width: 100%;
  height: 100%;
  padding: 24px 20px 24px 24px;
  border-radius: 34px;
  overflow: hidden;
  container-type: size;
  scroll-snap-align: center;
  scroll-snap-stop: always;
  text-decoration: none;
  user-select: none;
}
/* Net iets breder dan de kaart; op een laag scherm kleiner zodat de titel past */
.dish {
  position: absolute;
  --size: min(137cqw, 65cqh);
  left: calc(50cqw - var(--size) / 2);
  bottom: calc(var(--size) * -0.07);
  width: var(--size);
  max-width: none;
}
.facts {
  position: relative;
  display: flex;
  justify-content: space-between;
  font-size: 15px;
  font-weight: 600;
  padding-right: 4px;
}
.time {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.title {
  position: relative;
  display: block;
  margin-top: 20px;
  font-family: var(--title);
  line-height: 1;
  font-weight: 750;
  letter-spacing: -0.035em;
  text-wrap: balance;
  hyphens: auto;
  hyphenate-limit-chars: 14 6 6;
  overflow-wrap: break-word;
}
</style>
