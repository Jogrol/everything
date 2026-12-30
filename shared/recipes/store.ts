import { computed } from 'vue'
import { useCollection } from '../lib/collection'
import { useSession } from '../lib/session'
import { normalize } from '../shopping/categories'
import { normalizeRecipe, type Ingredient, type Recipe } from './model'

export type { Ingredient, Recipe }

export function useRecipes() {
  const { householdId } = useSession()
  const col = useCollection<Recipe>('recipes', householdId())

  const all = computed(() =>
    col.items.value.map(normalizeRecipe).sort((a, b) => b.created_at.localeCompare(a.created_at)),
  )
  const tags = computed(() => {
    const count = new Map<string, number>()
    for (const r of all.value) for (const t of r.tags) count.set(t, (count.get(t) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t)
  })

  return {
    ...col,
    all,
    tags,
    byId: (id: string) => all.value.find((r) => r.id === id) ?? null,
    search(query: string, tag: string | null) {
      const q = normalize(query)
      return all.value.filter(
        (r) =>
          (!tag || r.tags.includes(tag)) &&
          (!q || [r.title, ...r.tags, ...r.ingredients.map((i) => i.name)].some((s) => normalize(s).includes(q))),
      )
    },
    /** Verwijdert het recept en geeft een herstelfunctie terug. */
    async removeWithUndo(recipe: Recipe) {
      await col.remove(recipe.id)
      return () => col.insert({ ...recipe })
    },
  }
}
