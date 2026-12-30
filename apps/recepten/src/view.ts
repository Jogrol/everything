import { computed, ref, type MaybeRefOrGetter, toValue } from 'vue'
import { artFor } from '@shared/recipes/art'
import type { Recipe } from '@shared/recipes/store'

/** Het recept dat vooraan ligt; blijft staan als je heen en weer gaat. */
export const frontId = ref<string | null>(null)

/** Lange titels kleiner, zodat ze de foto niet raken. */
export function titleSize(title: string, big: number) {
  const n = title.length
  return `${n > 45 ? big * 0.7 : n > 30 ? big * 0.82 : big}px`
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function useLook(recipe: MaybeRefOrGetter<Recipe>) {
  const look = computed(() => {
    const r = toValue(recipe)
    return artFor(r, !!r.image_url).look
  })
  return {
    kind: computed(() => capital(toValue(recipe).tags[0] ?? 'Recept')),
    look,
    style: computed(() => ({ background: look.value.card, color: look.value.ink })),
  }
}
