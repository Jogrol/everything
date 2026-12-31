import type { Row } from '../lib/types'

export const categories = [
  { id: 'wonen', title: 'Wonen' },
  { id: 'kinderen', title: 'Kinderen' },
  { id: 'eten', title: 'Eten' },
  { id: 'auto', title: 'Auto' },
  { id: 'sparen', title: 'Sparen' },
  { id: 'abonnementen', title: 'Abonnementen' },
  { id: 'verzekeringen', title: 'Verzekeringen' },
  { id: 'overig', title: 'Overig' },
] as const

export type CategoryId = (typeof categories)[number]['id']
export type Period = 'month' | 'year'

export interface Cost extends Row {
  name: string
  amount_cents: number
  period: Period
  category: string
  variable: boolean
  notes: string | null
}

/** Wat je aan een post kunt veranderen. */
export const costFields = ['name', 'amount_cents', 'period', 'category', 'variable', 'notes'] as const satisfies readonly (keyof Cost)[]
export type CostValues = Pick<Cost, (typeof costFields)[number]>

export const categoryOf = (cost: Pick<Cost, 'category'>): CategoryId => categories.find((c) => c.id === cost.category)?.id ?? 'overig'
export const titleOf = (id: CategoryId) => categories.find((c) => c.id === id)!.title

/** Bedrag in centen, omgerekend naar de gekozen periode. */
export function centsPer(cost: Pick<Cost, 'amount_cents' | 'period'>, period: Period) {
  if (cost.period === period) return cost.amount_cents
  return period === 'year' ? cost.amount_cents * 12 : cost.amount_cents / 12
}

export const sum = (costs: Cost[], period: Period) => costs.reduce((total, c) => total + centsPer(c, period), 0)

const thousands = (whole: string) => whole.replace(/\B(?=(\d{3})+$)/g, '.')

/** Hele euro's met punten: "3.691". */
export const euros = (cents: number) => thousands(String(Math.round(cents / 100)))
export const money = (cents: number) => `€\u00a0${euros(cents)}`

/** Met centen als die er zijn: "4,58". Zo staat het ook in het invulveld. */
export function exact(cents: number) {
  const [whole, rest] = (cents / 100).toFixed(2).split('.')
  return rest === '00' ? whole! : `${whole},${rest}`
}

const MAX_CENTS = 1e9

/** "1.234,50" → 123450; null als het geen bedrag is. */
export function parseMoney(input: string): number | null {
  let text = input.replace(/[€\s]/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d{0,2})?$/.test(text)) text = text.replaceAll('.', '')
  text = text.replace(',', '.')
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null
  const cents = Math.round(Number(text) * 100)
  return cents <= MAX_CENTS ? cents : null
}

/** "Zwemles 38 per maand" → naam, bedrag en periode; wat er niet staat blijft weg. */
export function readCost(input: string): { name: string; amount?: string; period?: Period } {
  const text = input.trim().replace(/\s+/g, ' ')
  const m = text.match(/^(.*?\S)\s+€?\s?(\d[\d.]*(?:,\d{1,2})?)(?:\s*euro)?(?:\s+per\s+(maand|jaar))?$/i)
  if (!m || parseMoney(m[2]!) === null) return { name: text }
  return { name: m[1]!, amount: m[2]!, ...(m[3] ? { period: m[3].toLowerCase() === 'jaar' ? 'year' : 'month' } : {}) }
}
