import type { Row } from '../lib/types'

export interface ShoppingItem extends Row {
  name: string
  quantity: string | null
  category: string
  checked: boolean
  checked_at: string | null
  created_by: string | null
  not_at_jumbo: boolean
}
