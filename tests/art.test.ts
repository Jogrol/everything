import { describe, expect, it } from 'vitest'
import { artFor } from '../packages/shared/recipes/art'

const dish = (title: string, tags: string[] = []) => artFor({ id: 'x', title, tags }).dish

describe('tekening bij een recept', () => {
  it('kiest het meest bepalende woord in de titel', () => {
    expect(dish('Garnalen met feta')).toBe('garnalen')
    expect(dish('Bloemkoolsoufflé')).toBe('souffle')
    expect(dish('Zoete-aardappelkoekjes')).toBe('koekjes')
    expect(dish('Broccolisoep')).toBe('soep')
  })
  it('valt terug op de tags en daarna op een leeg bord', () => {
    expect(dish('Snel klaar', ['pasta'])).toBe('pompoen')
    expect(dish('Kip met citroen')).toBe('bord')
  })
})
