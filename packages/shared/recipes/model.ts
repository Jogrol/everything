import type { Row } from '../lib/types'

export interface Ingredient {
  name: string
  amount: number | null
  unit: string | null
  note: string | null
  pantry: boolean
}

export interface Recipe extends Row {
  title: string
  source_url: string | null
  image_url: string | null
  servings: number
  time_minutes: number | null
  tags: string[]
  ingredients: Ingredient[]
  steps: string[]
  notes: string | null
  created_by: string | null
}

function isIngredient(v: unknown): v is Ingredient {
  return !!v && typeof v === 'object' && typeof (v as Ingredient).name === 'string' && !!(v as Ingredient).name.trim()
}

/** Vult ontbrekende of ongeldige velden aan, per ingrediënt. */
export function normalizeRecipe(row: Recipe): Recipe {
  return {
    ...row,
    servings: Number.isInteger(row.servings) && row.servings > 0 ? row.servings : 4,
    tags: Array.isArray(row.tags) ? row.tags.filter((t) => typeof t === 'string') : [],
    steps: Array.isArray(row.steps) ? row.steps.filter((s) => typeof s === 'string' && s.trim()) : [],
    ingredients: Array.isArray(row.ingredients)
      ? row.ingredients.filter(isIngredient).map((i) => ({
          name: i.name,
          amount: typeof i.amount === 'number' && i.amount > 0 ? i.amount : null,
          unit: i.unit || null,
          note: i.note || null,
          pantry: i.pantry === true,
        }))
      : [],
  }
}

export function formatAmount(amount: number, unit: string | null) {
  const value = unit ? Number(amount.toFixed(amount < 10 ? 1 : 0)) : Math.ceil(amount)
  return String(value).replace('.', ',')
}

/** "200 g", "2 el", "3" of null (bv. "snufje zout" zonder hoeveelheid). */
export function ingredientQuantity(i: Ingredient, factor = 1) {
  if (i.amount === null) return i.unit
  return [formatAmount(i.amount * factor, i.unit), i.unit].filter(Boolean).join(' ')
}

export interface StepPart {
  text: string
  /** Ingrediënt met hoeveelheid, in de opgeslagen stap tussen [blokhaken] */
  ingredient: boolean
}

/** "Verhit [2 el olie]." → gewone tekst en gemarkeerde ingrediënten. Losse haken blijven tekst. */
export function stepParts(step: string): StepPart[] {
  return step
    .split(/\[([^[\]]*[^[\]\s][^[\]]*)\]/)
    .map((text, i) => ({ text, ingredient: i % 2 === 1 }))
    .filter((p) => p.text)
}

export function listName(name: string) {
  const s = name.trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}
