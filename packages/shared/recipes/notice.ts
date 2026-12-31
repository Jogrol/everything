import type { Difference } from '../lib/remote'
import type { Recipe } from './model'

export const recipeFields = [
  'title', 'source_url', 'image_url', 'servings', 'time_minutes', 'tags', 'ingredients', 'steps', 'notes',
] as const satisfies readonly (keyof Recipe)[]

/** Zegt in gewone taal wat er buiten de app om met de recepten gebeurde. */
export function describeRecipes({ added, removed, changed }: Difference<Recipe>): string | null {
  const count = added.length + removed.length + changed.length
  if (!count) return null
  if (count > 1) return `${count} recepten ${count === added.length ? 'bewaard' : count === removed.length ? 'verwijderd' : 'gewijzigd'}`
  if (added[0]) return `${added[0].title} is bewaard`
  if (removed[0]) return `${removed[0].title} is verwijderd`
  return `${changed[0]!.after.title} is gewijzigd`
}
