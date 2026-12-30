<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppIcon from '@shared/components/AppIcon.vue'
import BottomBar from '@shared/components/BottomBar.vue'
import { haptic } from '@shared/lib/platform'
import { useSession } from '@shared/lib/session'
import { isDemo } from '@shared/lib/supabase'
import { toast } from '@shared/lib/toast'
import { openInJumbo } from '@shared/shopping/jumbo'
import { useShopping, type ShoppingItem } from '@shared/shopping/store'
import { useTicking } from '@shared/shopping/ticking'
import AddSheet from './AddSheet.vue'
import ItemRow from './ItemRow.vue'
import ItemSheet from './ItemSheet.vue'
import OrderSheet from './OrderSheet.vue'

const shop = useShopping()
const { householdId, signOut } = useSession()
const { toggle, listed, basket } = useTicking(shop)
const groups = computed(() => shop.groupItems(listed.value))

const adding = ref(false)
const ordering = ref(false)
const menuOpen = ref(false)
const menuId = ref<string | null>(null)
const menuItem = computed(() => shop.items.value.find((i) => i.id === menuId.value) ?? null)

function openMenu(item: ShoppingItem) {
  haptic('warning')
  menuId.value = item.id
  menuOpen.value = true
}

function remove(item: ShoppingItem) {
  const copy = { ...item }
  shop.remove(item.id)
  toast(`${item.name} verwijderd`, { label: 'Herstel', run: () => shop.insert(copy) })
}

function clearBasket() {
  const items = basket.value.map((i) => ({ ...i }))
  shop.remove(items.map((i) => i.id))
  haptic()
  toast(`${items.length} ${items.length === 1 ? 'boodschap' : 'boodschappen'} gewist`, {
    label: 'Herstel',
    run: () => items.forEach((i) => shop.insert(i)),
  })
}

async function order() {
  if (isDemo) return toast('Bestellen werkt niet met voorbeeldgegevens.')
  if (!shop.jumboCount.value) return toast('Er staat niets op de lijst voor Jumbo.')
  try {
    await openInJumbo(householdId())
  } catch {
    toast('Jumbo kon niet worden geopend.')
  }
}

async function share() {
  const lines = shop.groupItems(shop.open.value).flatMap((g) => g.items.map((i) => `• ${i.name}${i.quantity ? ` (${i.quantity})` : ''}`))
  const text = `Boodschappen\n${lines.join('\n')}`
  try {
    if (navigator.share) return await navigator.share({ text })
    await navigator.clipboard.writeText(text)
    toast('Lijst gekopieerd')
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toast('Delen lukte niet.')
  }
}

onMounted(async () => {
  const start = new URLSearchParams(location.search).get('start')
  if (!start) return
  // Eén keer uitvoeren, niet opnieuw na herladen
  history.replaceState(null, '', location.pathname)
  if (start === 'toevoegen') adding.value = true
  if (start === 'jumbo') {
    await shop.refresh()
    order()
  }
})
</script>

<template>
  <main class="screen ground">
    <div class="card scroll">
      <header>
        <div class="grow">
          <h1>Boodschappen</h1>
          <p v-if="shop.open.value.length" data-count>{{ shop.open.value.length }} te halen</p>
        </div>
        <button v-if="shop.open.value.length" class="icon" aria-label="Deel lijst" @click="share"><AppIcon name="deel" /></button>
      </header>

      <section v-for="g in groups" :key="g.id">
        <h2>{{ g.title }}</h2>
        <TransitionGroup name="item">
          <ItemRow v-for="i in g.items" :key="i.id" :item="i" @toggle="toggle(i)" @hold="openMenu(i)" />
        </TransitionGroup>
      </section>

      <p v-if="!listed.length && !shop.loading.value" class="empty">
        {{ basket.length ? 'Alles ligt in het mandje.' : 'De lijst is leeg.' }}
      </p>

      <section v-if="basket.length" class="basket">
        <div class="head">
          <h2 class="grow">In het mandje</h2>
          <button class="quiet" @click="clearBasket">Wis</button>
        </div>
        <TransitionGroup name="item">
          <ItemRow v-for="i in basket" :key="i.id" :item="i" @toggle="toggle(i)" @hold="openMenu(i)" />
        </TransitionGroup>
      </section>

      <footer>
        <button class="quiet" @click="ordering = true">Volgorde afdelingen</button>
        <button v-if="!isDemo" class="quiet" @click="signOut">Uitloggen</button>
      </footer>
    </div>

    <BottomBar>
      <button class="round" aria-label="Bestel bij Jumbo" @click="order"><AppIcon name="kar" :size="26" /></button>
      <button class="pill" @click="adding = true"><AppIcon name="plus" :size="22" :stroke="2.3" />Toevoegen</button>
      <a class="round recepten" href="/recepten/" aria-label="Open Recepten"><AppIcon name="pan" :size="26" /></a>
    </BottomBar>

    <AddSheet v-model:open="adding" />
    <ItemSheet v-model:open="menuOpen" :item="menuItem" @remove="remove" />
    <OrderSheet v-model:open="ordering" />
  </main>
</template>

<style scoped>
.ground {
  background: #fff4cc;
}
.card {
  position: absolute;
  inset: calc(14px + var(--safe-top)) 14px var(--bar);
  padding: 24px 22px 20px;
  border-radius: 34px;
  background: var(--boodschappen);
}
header {
  display: flex;
  align-items: flex-start;
}
h1 {
  font-size: clamp(32px, 10.2vw, 40px);
  line-height: 1;
  letter-spacing: -0.04em;
}
header p {
  margin: 6px 0 0;
  font-size: 17px;
  font-weight: 550;
}
.icon {
  width: 48px;
  height: 48px;
  margin: -8px -10px 0 0;
  display: grid;
  place-items: center;
}
section {
  position: relative;
  margin-top: 24px;
}
h2 {
  margin-bottom: 7px;
  font: 700 15px/1.3 'Inter Variable', system-ui, sans-serif;
  letter-spacing: 0;
}
.head {
  display: flex;
  align-items: center;
}
.head h2 {
  margin: 0;
}
.empty {
  margin: 60px 0;
  font: 720 30px/1.05 var(--title);
  letter-spacing: -0.03em;
}
footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 36px;
  font-size: 15px;
}
.recepten {
  background: var(--recepten);
  color: #fff;
}
.item-enter-active,
.item-move {
  transition: transform 0.3s var(--ease), opacity 0.3s;
}
.item-enter-from {
  opacity: 0;
}
</style>
