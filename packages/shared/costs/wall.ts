import { categories, categoryOf, centsPer, sum, type CategoryId, type Cost, type Period } from './model'

export type BlockId = CategoryId | 'rest'

export interface Block {
  id: BlockId
  title: string
  /** Van hoog naar laag. */
  costs: Cost[]
  /** Centen in de gekozen periode. */
  total: number
  /** Deel van alle kosten, van 0 tot 1. */
  share: number
}

/** Kleiner dan dit deel is te klein voor een eigen blok. */
const TINY = 0.03

/** Elke soort een blok, van groot naar klein; de allerkleinste samen in "Rest". */
export function blocks(costs: Cost[], period: Period): Block[] {
  const all = sum(costs, period) || 1
  const make = (id: BlockId, title: string, list: Cost[]): Block => {
    const total = sum(list, period)
    return { id, title, total, share: total / all, costs: [...list].sort((a, b) => centsPer(b, period) - centsPer(a, period) || a.name.localeCompare(b.name)) }
  }
  const kinds = categories.map((c) => make(c.id, c.title, costs.filter((x) => categoryOf(x) === c.id))).filter((b) => b.costs.length)
  const tiny = kinds.filter((b) => b.share < TINY)
  // Eén klein blok samenvoegen levert niets op
  const merged = kinds.length > 3 && tiny.length > 1 ? tiny : []
  const own = kinds.filter((b) => !merged.includes(b)).sort((a, b) => b.total - a.total)
  return merged.length ? [...own, make('rest', 'Rest', merged.flatMap((b) => b.costs))] : own
}

/** Verdeelt ruimte naar gewicht, met een minimum per deel; samen precies de hele ruimte. */
export function divide(weights: number[], space: number, min: number): number[] {
  const floor = Math.min(min, space / weights.length)
  const free = space - floor * weights.length
  const total = weights.reduce((a, b) => a + b, 0)
  return weights.map((w) => floor + free * (total ? w / total : 1 / weights.length))
}

export interface Placed extends Block {
  width: number
  height: number
}

/** De muur: grootste blok onderaan, daarboven rijen van twee en drie. Bovenste rij eerst. */
export function wall(list: Block[], width: number, height: number, gap = 6): Placed[][] {
  const rows = [list.slice(0, 1), list.slice(1, 3), list.slice(3, 6), list.slice(6)].filter((r) => r.length)
  const heights = divide(rows.map((r) => r.reduce((a, b) => a + b.total, 0)), height - gap * (rows.length - 1), 60)
  return rows
    .map((row, i) => {
      const widths = divide(row.map((b) => b.total), width - gap * (row.length - 1), 82)
      return row.map((b, j) => ({ ...b, width: widths[j]!, height: heights[i]! }))
    })
    .reverse()
}
