import type { BlockId } from '@mini/shared/costs/wall'
import { color } from '@mini/shared/ui/theme'

/** Hoe donkerder het groen, hoe zwaarder de soort meestal weegt. */
const grounds: Record<BlockId, string> = {
  wonen: color.financien,
  kinderen: '#426E5F',
  eten: '#A3BDB1',
  auto: '#C6D7CF',
  sparen: '#DAE6E0',
  abonnementen: '#E4ECE8',
  verzekeringen: '#E4ECE8',
  overig: '#E4ECE8',
  rest: '#EAF0ED',
}

export const groundOf = (id: BlockId) => grounds[id]
export const inkOf = (id: BlockId) => (id === 'wonen' || id === 'kinderen' ? color.white : color.ink)
