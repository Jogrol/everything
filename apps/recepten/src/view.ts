import { createStore } from '@mini/shared/lib/store'
import { artFor } from '@mini/shared/recipes/art'
import type { Recipe } from '@mini/shared/recipes/store'

/** Het recept dat vooraan ligt; ook na het openen van een recept via Alles. */
export const frontId = createStore<string | null>(null)

/** Lange titels kleiner, en nooit zo groot dat het langste woord niet op een regel past. */
export function titleSize(title: string, big: number, width: number) {
  const n = title.length
  const size = n > 45 ? big * 0.7 : n > 30 ? big * 0.82 : big
  const longest = Math.max(...title.split(/[\s-]+/).map((w) => w.length))
  return Math.round(Math.min(size, width / (longest * 0.56)))
}

export const kind = (r: Recipe) => {
  const tag = r.tags[0] ?? 'Recept'
  return tag.charAt(0).toUpperCase() + tag.slice(1)
}

export const groundOf = (r: Pick<Recipe, 'id' | 'title' | 'tags' | 'image_url'>) => artFor(r, !!r.image_url).ground
