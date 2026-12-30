<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomBar from '@shared/components/BottomBar.vue'
import { setThemeColor } from '@shared/lib/platform'
import { artFor } from '@shared/recipes/art'
import { useRecipes } from '@shared/recipes/store'
import DeckCard from './DeckCard.vue'
import EmptyState from './EmptyState.vue'
import ListButton from './ListButton.vue'
import ShopSheet from './ShopSheet.vue'
import { frontId } from './view'

const recipes = useRecipes()
const deck = ref<HTMLElement>()
const shopping = ref(false)
const front = computed(() => recipes.byId(frontId.value ?? '') ?? recipes.all.value[0] ?? null)
const ground = computed(() => (front.value ? artFor(front.value, !!front.value.image_url).look.tint : '#F4F1F0'))
watch(ground, setThemeColor, { immediate: true })

const cards = () => [...(deck.value?.children ?? [])] as HTMLElement[]

function onScroll() {
  const el = deck.value
  const [a, b] = cards()
  if (!el || !a) return
  const step = b ? b.offsetLeft - a.offsetLeft : 1
  frontId.value = recipes.all.value[Math.round(el.scrollLeft / step)]?.id ?? null
}

/** Leg het recept dat je het laatst bekeek weer vooraan. */
async function restore() {
  await nextTick()
  const i = recipes.all.value.findIndex((r) => r.id === frontId.value)
  const [first] = cards()
  const card = cards()[i]
  if (deck.value && first && card) deck.value.scrollTo({ left: card.offsetLeft - first.offsetLeft, behavior: 'instant' })
}
onMounted(restore)
</script>

<template>
  <main class="screen ground" :style="{ background: ground }">
    <h1 class="hidden">Recepten</h1>
    <template v-if="front">
      <div ref="deck" class="deck" @scroll.passive="onScroll">
        <DeckCard v-for="(r, i) in recipes.all.value" :key="r.id" :recipe="r" :lazy="i > 1" />
      </div>
      <ShopSheet v-model:open="shopping" :recipe="front" />
    </template>
    <EmptyState v-else-if="!recipes.loading.value" />

    <BottomBar>
      <RouterLink class="round" to="/alle" aria-label="Alle recepten"><AppIcon name="raster" :size="26" /></RouterLink>
      <button class="pill" :disabled="!front" @click="shopping = true"><AppIcon name="plus" :size="22" :stroke="2.3" />Zet op de lijst</button>
      <ListButton />
    </BottomBar>
  </main>
</template>

<style scoped>
.ground {
  transition: background-color 0.5s;
}
.hidden {
  position: absolute;
  clip-path: inset(50%);
}
.deck {
  position: absolute;
  inset: calc(14px + var(--safe-top)) 0 var(--bar);
  display: flex;
  gap: 10px;
  padding: 0 20px;
  overflow: auto hidden;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scroll-padding: 0 20px;
  scrollbar-width: none;
}
.deck::-webkit-scrollbar {
  display: none;
}
</style>
