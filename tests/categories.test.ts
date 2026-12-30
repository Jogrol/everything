import { describe, expect, it } from 'vitest'
import { categoryFromJumbo, orderedCategories, stepQuantity } from '../packages/shared/shopping/categories'

describe('categoryFromJumbo', () => {
  it('vertaalt bekende Jumbo-afdelingen', () => {
    expect(categoryFromJumbo('Zuivel, boter en eieren')).toBe('zuivel')
    expect(categoryFromJumbo('Aardappelen, groente en fruit')).toBe('groente-fruit')
  })
  it('geeft null bij onbekend of leeg', () => {
    expect(categoryFromJumbo('Iets heel anders')).toBeNull()
    expect(categoryFromJumbo(null)).toBeNull()
  })
})

describe('stepQuantity', () => {
  it('telt stuks, ook zonder hoeveelheid', () => {
    expect(stepQuantity(null, 1)).toBe('2')
    expect(stepQuantity('2', -1)).toBe('1')
    expect(stepQuantity('2 pakken', 1)).toBe('3 pakken')
  })
  it('neemt stappen die bij de eenheid passen', () => {
    expect(stepQuantity('500 g', 1)).toBe('600 g')
    expect(stepQuantity('500 g', -1)).toBe('450 g')
    expect(stepQuantity('1,5 kg', -1)).toBe('1 kg')
  })
  it('stopt voor nul en bij vrije tekst', () => {
    expect(stepQuantity('1', -1)).toBeNull()
    expect(stepQuantity('50 g', -1)).toBeNull()
    expect(stepQuantity('een beetje', 1)).toBeNull()
  })
})

describe('orderedCategories', () => {
  it('volgt de opgeslagen volgorde en zet onbekende achteraan', () => {
    const ids = orderedCategories(['dranken', 'brood']).map((c) => c.id)
    expect(ids.slice(0, 2)).toEqual(['dranken', 'brood'])
    expect(ids).toHaveLength(12)
  })
  it('valt terug op standaard bij leeg', () => {
    expect(orderedCategories(null)[0].id).toBe('groente-fruit')
  })
})
