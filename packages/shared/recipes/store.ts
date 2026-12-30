import { useMemo } from 'react'
import { getCollection } from '../lib/collection'
import { useSession } from '../lib/session'
import { useStore } from '../lib/store'
import { normalize } from '../shopping/categories'
import { normalizeRecipe, type Ingredient, type Recipe } from './model'

export type { Ingredient, Recipe }

export function useRecipes() {
  const { household } = useSession()
  const col = getCollection<Recipe>('recipes', household?.id ?? '')
  const items = useStore(col.items)
  const loading = useStore(col.loading)

  const all = useMemo(() => items.map(normalizeRecipe).sort((a, b) => b.created_at.localeCompare(a.created_at)), [items])
  const tags = useMemo(() => {
    const count = new Map<string, number>()
    for (const r of all) for (const t of r.tags) count.set(t, (count.get(t) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t)
  }, [all])

  return {
    all,
    tags,
    loading,
    update: col.update,
    byId: (id: string | null) => all.find((r) => r.id === id) ?? null,
    search(query: string, tag: string | null) {
      const q = normalize(query)
      return all.filter(
        (r) =>
          (!tag || r.tags.includes(tag)) &&
          (!q || [r.title, ...r.tags, ...r.ingredients.map((i) => i.name)].some((s) => normalize(s).includes(q))),
      )
    },
    /** Verwijdert het recept en geeft een herstelfunctie terug. */
    async removeWithUndo(recipe: Recipe) {
      await col.remove(recipe.id)
      return () => void col.insert({ ...recipe })
    },
  }
}
