<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomBar from '@shared/components/BottomBar.vue'
import { setThemeColor } from '@shared/lib/platform'
import { toast } from '@shared/lib/toast'
import { artFor } from '@shared/recipes/art'
import { ingredientQuantity, stepParts } from '@shared/recipes/model'
import { useRecipes, type Recipe } from '@shared/recipes/store'
import DishImage from './DishImage.vue'
import EditSheet from './EditSheet.vue'
import ListButton from './ListButton.vue'
import ShopSheet from './ShopSheet.vue'
import { frontId, titleSize } from './view'

const props = defineProps<{ id: string }>()
const router = useRouter()
const recipes = useRecipes()
const recipe = computed(() => recipes.byId(props.id))
const look = computed(() => (recipe.value ? artFor(recipe.value, !!recipe.value.image_url).look : null))
const shopping = ref(false)
const editing = ref(false)

watch(look, (l) => l && setThemeColor(l.card), { immediate: true })
frontId.value = props.id

const source = computed(() => {
  try {
    const url = new URL(recipe.value?.source_url ?? '')
    return /^https?:$/.test(url.protocol) ? { href: url.href, host: url.hostname.replace(/^www\./, '') } : null
  } catch {
    return null
  }
})

/** Korte hoeveelheden ("20 g oregano") niet over twee regels breken. */
const together = (text: string) => (text.length <= 20 ? text.replaceAll(' ', '\u00a0') : text)

function close() {
  if (history.state?.back) router.back()
  else router.replace('/')
}

async function remove(gone: Recipe) {
  editing.value = false
  const undo = await recipes.removeWithUndo(gone)
  toast(`${gone.title} verwijderd`, { label: 'Herstel', run: undo }, 6000)
  close()
}
</script>

<template>
  <main class="screen" :style="{ background: look?.card ?? '#F4F1F0', color: look?.ink }">
    <div v-if="recipe && look" class="page scroll">
      <header>
        <p>{{ recipe.tags.join(', ') }}</p>
        <button class="edit" aria-label="Bewerk" @click="editing = true"><AppIcon name="pen" /></button>
        <h1 :style="{ fontSize: titleSize(recipe.title, 44) }">{{ recipe.title }}</h1>
        <DishImage :recipe="recipe" class="dish" />
      </header>

      <article>
        <div class="facts num">
          <span v-if="recipe.time_minutes"><AppIcon name="klok" :size="19" />{{ recipe.time_minutes }} min</span>
          <span><AppIcon name="pers" :size="19" />{{ recipe.servings }} {{ recipe.servings === 1 ? 'persoon' : 'personen' }}</span>
          <a v-if="source" :href="source.href" target="_blank" rel="noopener"><AppIcon name="link" :size="19" />{{ source.host }}</a>
        </div>

        <h2>Nodig</h2>
        <ul>
          <li v-for="(i, n) in recipe.ingredients" :key="n">
            <b class="num">{{ ingredientQuantity(i) }}</b>
            <span class="grow">{{ i.name }}<span v-if="i.note" class="sub">{{ i.note }}</span></span>
          </li>
        </ul>

        <template v-if="recipe.steps.length">
          <h2>Zo maak je het</h2>
          <ol>
            <li v-for="(s, n) in recipe.steps" :key="n">
              <b aria-hidden="true">{{ n + 1 }}</b>
              <p><template v-for="(p, k) in stepParts(s)" :key="k"><mark v-if="p.ingredient" :style="{ background: look.tint }">{{ together(p.text) }}</mark><template v-else>{{ p.text }}</template></template></p>
            </li>
          </ol>
        </template>

        <p v-if="recipe.notes" class="notes" :style="{ background: look.tint }">{{ recipe.notes }}</p>
      </article>
    </div>
    <div v-else-if="!recipes.loading.value" class="gone"><h1>Dit recept is er niet meer</h1></div>

    <BottomBar :fade="recipe ? '#fff' : undefined">
      <button class="round close" aria-label="Sluit recept" @click="close"><AppIcon name="neer" :size="26" /></button>
      <button class="pill" :disabled="!recipe" @click="shopping = true"><AppIcon name="plus" :size="22" :stroke="2.3" />Zet op de lijst</button>
      <ListButton />
    </BottomBar>

    <template v-if="recipe">
      <ShopSheet v-model:open="shopping" :recipe="recipe" />
      <EditSheet v-model:open="editing" :recipe="recipe" @remove="remove(recipe)" />
    </template>
  </main>
</template>

<style scoped>
.page {
  height: 100%;
}
header {
  position: relative;
  min-height: calc(430px + var(--safe-top));
  padding: calc(26px + var(--safe-top)) 20px 0 24px;
  overflow: hidden;
}
header p {
  margin: 0 44px 0 0;
  font-size: 15px;
  font-weight: 600;
}
header p::first-letter {
  text-transform: uppercase;
}
.edit {
  position: absolute;
  right: 14px;
  top: calc(14px + var(--safe-top));
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
}
h1 {
  margin-top: 19px;
  line-height: 1;
  letter-spacing: -0.035em;
  text-wrap: balance;
  hyphens: auto;
  hyphenate-limit-chars: 14 6 6;
  overflow-wrap: break-word;
}
.dish {
  width: min(380px, 97vw);
  margin: 24px auto -170px;
  max-width: none;
  position: relative;
  left: -2px;
}
article {
  position: relative;
  min-height: calc(100dvh - 430px);
  padding: 24px 24px calc(var(--bar) + 28px);
  border-radius: 34px 34px 0 0;
  background: #fff;
  color: var(--ink);
}
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  font-size: 15px;
  font-weight: 550;
}
.facts > * {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
h2 {
  margin: 26px 0 6px;
  font-size: 27px;
}
ul,
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
ul li {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  gap: 10px;
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
  font-size: 17px;
}
ul b {
  font-weight: 650;
}
.sub {
  font-size: 15px;
}
h2:has(+ ol) {
  margin: 34px 0 14px;
}
ol {
  display: grid;
  gap: 20px;
}
ol li {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr);
  gap: 10px;
  font-size: 18px;
  line-height: 1.6;
}
ol b {
  font: 750 26px/28px var(--title);
}
ol p {
  margin: 0;
}
mark {
  padding: 2px 6px;
  border-radius: 7px;
  color: inherit;
  font-weight: 650;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
.notes {
  margin: 28px 0 0;
  padding: 18px 20px;
  border-radius: 22px;
  line-height: 1.5;
  white-space: pre-line;
}
.close {
  background: #efece8;
}
.gone {
  padding: 80px 24px;
}
.gone h1 {
  font-size: 40px;
  color: var(--ink);
}
</style>
