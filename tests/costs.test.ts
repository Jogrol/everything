import { describe, expect, it } from 'vitest'
import { euros, exact, parseMoney, readCost, sum, type Cost } from '../packages/shared/costs/model'
import { describeCosts } from '../packages/shared/costs/notice'
import { blocks, divide, wall } from '../packages/shared/costs/wall'

let n = 0
const cost = (name: string, euro: number, category: string, extra: Partial<Cost> = {}): Cost => ({
  id: String(++n), household_id: 'h', created_at: '2026-01-01', name, amount_cents: euro * 100, period: 'month', category, variable: false, notes: null, ...extra,
})

describe('bedragen', () => {
  it('leest wat je in Nederland typt', () => {
    expect(['38', '4,58', '4.58', '1.180', '1.234,50', '€ 12', ',5'].map(parseMoney)).toEqual([3800, 458, 458, 118000, 123450, 1200, 50])
    expect(['', 'abc', '1,2,3', '-5', '4,589', '99999999999'].map(parseMoney)).toEqual([null, null, null, null, null, null])
  })
  it('schrijft een bedrag zo dat het weer te lezen is', () => {
    for (const cents of [0, 5, 458, 3800, 118000, 123450]) expect(parseMoney(exact(cents))).toBe(cents)
    expect(euros(123456789)).toBe('1.234.568')
  })
  it('haalt bedrag en periode uit de naam', () => {
    expect(readCost('Zwemles 38 per maand')).toEqual({ name: 'Zwemles', amount: '38', period: 'month' })
    expect(readCost('Gemeente € 1.180 per jaar')).toEqual({ name: 'Gemeente', amount: '1.180', period: 'year' })
    expect(readCost('Netflix 13,99')).toEqual({ name: 'Netflix', amount: '13,99' })
    expect(readCost('Zwemles')).toEqual({ name: 'Zwemles' })
    expect(readCost('Formule 1 tickets')).toEqual({ name: 'Formule 1 tickets' })
  })
  it('rekent maand en jaar in elkaar om', () => {
    const list = [cost('a', 120, 'wonen', { period: 'year' }), cost('b', 5, 'eten')]
    expect(sum(list, 'month')).toBe(1500)
    expect(sum(list, 'year')).toBe(18000)
  })
})

describe('muur', () => {
  const list = [cost('Huur', 1000, 'wonen'), cost('Opvang', 500, 'kinderen'), cost('Eten', 400, 'eten'), cost('Sport', 5, 'abonnementen'), cost('Bank', 4, 'overig'), cost('Vreemd', 3, 'bestaat-niet')]
  it('zet de kleinste samen en verliest geen cent', () => {
    const made = blocks(list, 'month')
    expect(made.map((b) => b.id)).toEqual(['wonen', 'kinderen', 'eten', 'rest'])
    expect(made.reduce((a, b) => a + b.total, 0)).toBe(sum(list, 'month'))
    expect(made.at(-1)!.costs.map((c) => c.name)).toEqual(['Sport', 'Bank', 'Vreemd'])
  })
  it('laat een enkel klein blok zijn eigen naam', () => {
    expect(blocks(list.slice(0, 4), 'month').map((b) => b.id)).toEqual(['wonen', 'kinderen', 'eten', 'abonnementen'])
  })
  it('vult precies de ruimte', () => {
    expect(divide([1, 3], 100, 10)).toEqual([30, 70])
    expect(divide([0, 0], 100, 10)).toEqual([50, 50])
    const rows = wall(blocks(list, 'month'), 350, 470)
    expect(rows.reduce((a, r) => a + r[0]!.height, 0) + 6 * (rows.length - 1)).toBeCloseTo(470)
    for (const r of rows) expect(r.reduce((a, b) => a + b.width, 0) + 6 * (r.length - 1)).toBeCloseTo(350)
    expect(rows.at(-1)![0]!.id).toBe('wonen')
    expect(wall([], 350, 470)).toEqual([])
  })
})

describe('melding', () => {
  const none = { added: [], removed: [], changed: [] }
  it('zegt wat er veranderde', () => {
    const before = cost('Energie', 165, 'wonen')
    expect(describeCosts(none)).toBeNull()
    expect(describeCosts({ ...none, changed: [{ before, after: { ...before, amount_cents: 15000 } }] })).toBe('Energie staat nu op €\u00a0150')
    expect(describeCosts({ ...none, changed: [{ before, after: { ...before, notes: 'x' } }] })).toBe('Energie is gewijzigd')
    expect(describeCosts({ ...none, removed: [before] })).toBe('Energie is verwijderd')
    expect(describeCosts({ ...none, added: [before, before] })).toBe('2 posten toegevoegd')
  })
})
