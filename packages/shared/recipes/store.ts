import { useEffect, useMemo, useRef } from 'react'
import { getCollection } from '../lib/collection'
import { difference, restore } from '../lib/remote'
import { useSession } from '../lib/session'
import { useStore } from '../lib/store'
import { toastUndo } from '../lib/toast'
import { normalize } from '../shopping/categories'
import { normalizeRecipe, type Ingredient, type Recipe } from './model'
import { describeRecipes, recipeFields } from './notice'

export type { Ingredient, Recipe }

/** Nieuwste eerst, zoals de app ze toont. */
export const sorted = (items: Recipe[]) => items.map(normalizeRecipe).sort((a, b) => b.created_at.localeCompare(a.created_at))

export function searchRecipes(all: Recipe[], query: string, tag: string | null) {
  const q = normalize(query)
  return all.filter(
    (r) =>
      (!tag || r.tags.includes(tag)) &&
      (!q || [r.title, ...r.tags, ...r.ingredients.map((i) => i.name)].some((s) => normalize(s).includes(q))),
  )
}

export function useRecipes() {
  const { household } = useSession()
  const col = getCollection<Recipe>('recipes', household?.id ?? '')
  const items = useStore(col.items)
  const loading = useStore(col.loading)

  const all = useMemo(() => sorted(items), [items])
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
    search: (query: string, tag: string | null) => searchRecipes(all, query, tag),
    /** Verwijdert het recept en geeft een herstelfunctie terug. */
    async removeWithUndo(recipe: Recipe) {
      await col.remove(recipe.id)
      return () => void col.insert({ ...recipe })
    },
  }
}

/** Laat zien wat Claude, Thuis of een andere telefoon veranderde. */
export function useRecipeNotices(onAdded?: (recipe: Recipe) => void) {
  const { household } = useSession()
  const hid = household?.id ?? ''
  const show = useRef(onAdded)
  show.current = onAdded
  useEffect(() => {
    const col = getCollection<Recipe>('recipes', hid)
    return col.onRemote((before, after) => {
      const changes = difference(before, after, recipeFields)
      const text = describeRecipes(changes)
      if (!text) return
      if (changes.added.length === 1) show.current?.(changes.added[0]!)
      toastUndo(text, () => restore(col, changes, recipeFields), 9000)
    })
  }, [hid])
}
