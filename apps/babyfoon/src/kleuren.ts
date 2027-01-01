import { color } from '@mini/shared/ui/theme'

/** Het scherm van de ouder kan donker, voor op het nachtkastje. */
export const licht = {
  grond: color.babyfoonGrond, inkt: color.ink, grijs: '#625B60', kaart: color.white, knop: '#EFE8ED', zacht: '#EBDFE8',
  accent: color.babyfoon, stil: '#CDBFCA', balk: '#FFFFFFF2', rand: '#17191B17', vast: color.ink, vastInkt: color.white, let: '#A63D29',
}
export const donker: Kleuren = {
  grond: '#110D10', inkt: '#D9CED6', grijs: '#9C8F98', kaart: '#1B1519', knop: '#2A2127', zacht: '#2A1E27',
  accent: '#8A5A80', stil: '#51444D', balk: '#1B1519F2', rand: '#FFFFFF14', vast: '#D9CED6', vastInkt: color.ink, let: '#E58B77',
}
export type Kleuren = typeof licht
export const ALARM = '#A63D29'
