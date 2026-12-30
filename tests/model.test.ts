import { describe, expect, it } from 'vitest'
import { formatAmount, ingredientQuantity, normalizeRecipe, stepParts, type Recipe } from '../packages/shared/recipes/model'

describe('recept-model', () => {
  it('schaalt en rondt af per soort eenheid', () => {
    expect(formatAmount(1.5, null)).toBe('2')
    expect(formatAmount(1.25, 'el')).toBe('1,3')
    expect(formatAmount(312.5, 'g')).toBe('313')
  })

  it('toont hoeveelheid met eenheid, of alleen de eenheid zonder getal', () => {
    const base = { name: 'x', note: null, pantry: false }
    expect(ingredientQuantity({ ...base, amount: 200, unit: 'g' }, 1.5)).toBe('300 g')
    expect(ingredientQuantity({ ...base, amount: 2, unit: null })).toBe('2')
    expect(ingredientQuantity({ ...base, amount: null, unit: 'snufje' })).toBe('snufje')
    expect(ingredientQuantity({ ...base, amount: null, unit: null })).toBeNull()
  })

  it('markeert ingrediënten tussen blokhaken in een stap', () => {
    expect(stepParts('Verhit [2 el olie] en bak [1 ui].')).toEqual([
      { text: 'Verhit ', ingredient: false },
      { text: '2 el olie', ingredient: true },
      { text: ' en bak ', ingredient: false },
      { text: '1 ui', ingredient: true },
      { text: '.', ingredient: false },
    ])
    expect(stepParts('[3 eieren]')).toEqual([{ text: '3 eieren', ingredient: true }])
  })

  it('laat stappen zonder of met losse haken heel', () => {
    for (const s of ['Bak 8 minuten.', 'Roer [ goed', 'Leeg [] vak', 'Leeg [ ] vak'])
      expect(stepParts(s).map((p) => p.text).join('')).toBe(s)
    expect(stepParts('Bak 8 minuten.')).toEqual([{ text: 'Bak 8 minuten.', ingredient: false }])
  })

  it('leest kapotte opgeslagen data per entry', () => {
    const row = {
      id: 'r',
      household_id: 'h',
      created_at: '2026-01-01T00:00:00.000Z',
      title: 'Soep',
      servings: 0,
      tags: null,
      steps: 'kook',
      ingredients: [{ name: 'Wortel', amount: '2' }, { amount: 1 }, null],
    } as unknown as Recipe
    expect(normalizeRecipe(row)).toMatchObject({
      servings: 4,
      tags: [],
      steps: [],
      ingredients: [{ name: 'Wortel', amount: null, unit: null, pantry: false }],
    })
  })
})
