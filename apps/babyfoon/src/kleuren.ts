import { color } from '@mini/shared/ui/theme'
import { day, night, type Tone } from '@mini/shared/ui/tone'

/** De huisstijl met wat Babyfoon er zelf bij heeft: de kleuren van de schijf en het verloop. */
export interface Kleuren extends Tone {
  accent: string
  /** Rustig: de schijf en de stille balkjes. */
  zacht: string
  stil: string
}
export const licht: Kleuren = { ...day, ground: color.babyfoonGrond, pale: '#EFE8ED', accent: color.babyfoon, zacht: '#EBDFE8', stil: '#CDBFCA' }
/** Voor op het nachtkastje: donkerder en warmer dan de gewone donkere stand. */
export const donker: Kleuren = {
  ...night,
  ground: '#110D10',
  sheet: '#1B1519',
  card: '#1B1519',
  bar: '#1B1519F2',
  ink: '#D9CED6',
  soft: '#9C8F98',
  faint: '#9C8F98',
  pale: '#2A2127',
  main: '#D9CED6',
  accent: '#8A5A80',
  zacht: '#2A1E27',
  stil: '#51444D',
}
