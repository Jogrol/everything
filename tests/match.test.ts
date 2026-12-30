import { describe, expect, it } from 'vitest'
import { suggest } from '../packages/shared/shopping/match'

const list = [
  { name: 'Yoghurt', uses: 5 },
  { name: 'Halfvolle melk', uses: 9 },
  { name: 'Melkpoeder', uses: 1 },
  { name: 'Brood', uses: 3 },
]

describe('suggest', () => {
  it('matcht op begin van naam en woord, gesorteerd op relevantie en gebruik', () => {
    expect(suggest('mel', list, new Set()).map((c) => c.name)).toEqual(['Melkpoeder', 'Halfvolle melk'])
  })
  it('vergeeft een tikfout', () => {
    expect(suggest('yogurt', list, new Set()).map((c) => c.name)).toEqual(['Yoghurt'])
  })
  it('slaat items over die al op de lijst staan', () => {
    expect(suggest('bro', list, new Set(['brood']))).toEqual([])
  })
  it('geeft niets bij minder dan 2 tekens', () => {
    expect(suggest('m', list, new Set())).toEqual([])
  })
})
