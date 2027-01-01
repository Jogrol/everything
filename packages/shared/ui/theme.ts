import { Easing } from 'react-native-reanimated'

/** Huisstijl "Licht": lichte grond, witte kaarten, één rustige kleur per app. */
export const color = {
  ink: '#17191B',
  soft: '#565C60',
  faint: '#63696E',
  line: '#17191B0F',
  edge: '#17191B1F',
  field: '#F1F3F2',
  pale: '#EDF0EF',
  paper: '#F6F7F6',
  danger: '#A5341F',
  dangerPale: '#F7E9E5',
  white: '#FFFFFF',
  boodschappen: '#F0C552',
  boodschappenGrond: '#FBF8EF',
  /** Leesbaar geel: lijnen en tekst op een lichte grond. */
  boodschappenInkt: '#8A6500',
  recepten: '#A63D29',
  receptenGrond: '#FFFFFF',
  receptenInkt: '#98402D',
  financien: '#1D4A3C',
  financienGrond: '#F8F9F8',
  taken: '#2F4A73',
  takenGrond: '#F5F7FA',
  babyfoon: '#6B4263',
  babyfoonGrond: '#F8F5F7',
}
export const radius = { card: 32, group: 24, sheet: 34, button: 30, field: 16 }
export const shadow = {
  card: '0 0 0 0.5px #17191B12, 0 14px 36px -20px #17191B2B',
  bar: '0 0 0 0.5px #17191B17, 0 18px 40px -18px #17191B40',
  toast: '0 0 0 0.5px #17191B1A, 0 18px 44px -14px #17191B52',
}
/** Zijkant van elk scherm. */
export const EDGE = 16
export const BAR_HEIGHT = 74
/** Ruimte onder de zwevende balk: boven de systeembalk, of een vaste marge als die er niet is. */
export const barBottom = (inset: number) => (inset ? inset + 6 : 16)
/** Waar de inhoud boven de balk ophoudt. */
export const aboveBar = (inset: number) => barBottom(inset) + BAR_HEIGHT + 14
export const ease = Easing.bezier(0.2, 0.7, 0.3, 1)
