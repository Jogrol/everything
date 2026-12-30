<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomBar from '@shared/components/BottomBar.vue'
import { setThemeColor } from '@shared/lib/platform'
import { useSession } from '@shared/lib/session'
import { isDemo } from '@shared/lib/supabase'
import { useRecipes } from '@shared/recipes/store'
import AllCard from './AllCard.vue'
import EmptyState from './EmptyState.vue'
import ListButton from './ListButton.vue'
import { filter } from './filter'

const recipes = useRecipes()
const { signOut } = useSession()
const field = ref<HTMLInputElement>()
const page = ref<HTMLElement>()
const shown = computed(() => recipes.search(filter.query, filter.tag))

setThemeColor('#F4F1F0')
onMounted(() => {
  page.value?.scrollTo({ top: filter.scroll, behavior: 'instant' })
  // Vanaf het snelmenu op het beginscherm
  if (new URLSearchParams(location.search).has('zoek')) field.value?.focus()
})
</script>

<template>
  <main class="screen ground">
    <div ref="page" class="page scroll" @scroll.passive="filter.scroll = page?.scrollTop ?? 0">
      <h1>Recepten</h1>
      <div v-if="recipes.tags.value.length" class="tags scroll">
        <button :aria-pressed="!filter.tag" @click="filter.tag = null">Alles</button>
        <button v-for="t in recipes.tags.value" :key="t" :aria-pressed="filter.tag === t" @click="filter.tag = filter.tag === t ? null : t">
          {{ t }}
        </button>
      </div>
      <div class="grid"><AllCard v-for="r in shown" :key="r.id" :recipe="r" /></div>
      <p v-if="recipes.all.value.length && !shown.length" class="none">Geen recept gevonden.</p>
      <button v-if="!isDemo" class="quiet out" @click="signOut">Uitloggen</button>
    </div>
    <EmptyState v-if="!recipes.all.value.length && !recipes.loading.value" />

    <BottomBar fade="#F4F1F0">
      <RouterLink class="round" to="/" aria-label="Terug naar de kaarten"><AppIcon name="kaart" :size="26" /></RouterLink>
      <form class="search" role="search" @submit.prevent="field?.blur()">
        <AppIcon name="zoek" :size="22" :stroke="2.3" />
        <input
          ref="field"
          v-model="filter.query"
          type="search"
          placeholder="Zoek recept"
          aria-label="Zoek op recept of ingrediënt"
          enterkeyhint="search"
          autocomplete="off"
        />
      </form>
      <ListButton />
    </BottomBar>
  </main>
</template>

<style scoped>
.ground {
  background: #f4f1f0;
}
.page {
  height: 100%;
  padding: calc(26px + var(--safe-top)) 16px calc(var(--bar) + 18px);
}
h1 {
  margin: 0 4px;
  font-size: 40px;
}
.tags {
  display: flex;
  gap: 8px;
  overflow: auto hidden;
  margin: 18px -16px 16px;
  padding: 0 16px;
}
.tags button {
  flex: none;
  height: 44px;
  padding: 0 17px;
  border-radius: 22px;
  background: #fff;
  font-size: 15px;
  font-weight: 600;
}
.tags [aria-pressed='true'] {
  background: var(--ink);
  color: #fff;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.none {
  margin: 40px 0;
  text-align: center;
}
.out {
  display: block;
  margin: 28px auto 0;
}
.search {
  flex: 1;
  min-width: 0;
  height: 60px;
  padding: 0 16px;
  border-radius: 30px;
  background: var(--ink);
  color: #fff;
  display: flex;
  align-items: center;
  gap: 9px;
}
input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  background: none;
  font-size: 17px;
  appearance: none;
}
input::placeholder {
  color: #cfcac2;
}
input::-webkit-search-cancel-button {
  filter: invert(1) grayscale(1);
}
</style>
