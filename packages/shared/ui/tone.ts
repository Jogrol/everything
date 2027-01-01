import { createContext, useContext } from 'react'
import { color, shadow } from './theme'

/** De kleuren die omslaan als een app donker kan. Alle gezamenlijke onderdelen lezen ze hier. */
export interface Tone {
  dark: boolean
  ground: string
  /** Paneel van onderen. */
  sheet: string
  /** Kaart op de grond of in een paneel. */
  card: string
  /** Zwevende balk en melding. */
  bar: string
  ink: string
  soft: string
  faint: string
  line: string
  edge: string
  pale: string
  field: string
  pressed: string
  /** De hoofdknop en wat erop staat. */
  main: string
  mainInk: string
  /** De gekozen stand in een rijtje. */
  part: string
  danger: string
  dangerPale: string
  cardShadow?: string
  barShadow: string
  toastShadow: string
}

export const day: Tone = {
  dark: false,
  ground: color.paper,
  sheet: color.paper,
  card: color.white,
  bar: '#FFFFFFF2',
  ink: color.ink,
  soft: color.soft,
  faint: color.faint,
  line: color.line,
  edge: color.edge,
  pale: color.pale,
  field: color.white,
  pressed: color.paper,
  main: color.ink,
  mainInk: color.white,
  part: color.white,
  danger: color.danger,
  dangerPale: color.dangerPale,
  cardShadow: shadow.card,
  barShadow: shadow.bar,
  toastShadow: shadow.toast,
}

export const night: Tone = {
  dark: true,
  ground: '#121314',
  sheet: '#1F2123',
  card: '#FFFFFF0F',
  bar: '#1F2123',
  ink: '#EFEDEA',
  soft: '#A6A9AB',
  faint: '#A6A9AB',
  line: '#FFFFFF14',
  edge: '#FFFFFF24',
  pale: '#FFFFFF17',
  field: '#FFFFFF17',
  pressed: '#FFFFFF0A',
  main: '#EFEDEA',
  mainInk: color.ink,
  part: '#FFFFFF24',
  danger: '#E58B77',
  dangerPale: '#E58B7729',
  barShadow: '0 0 0 0.5px #FFFFFF24, 0 18px 40px -18px #000000',
  toastShadow: '0 0 0 0.5px #FFFFFF24, 0 18px 44px -14px #000000',
}

/** Zet `<ToneContext value={night}>` om een scherm of app heen om alles erin donker te maken. */
export const ToneContext = createContext(day)
export const useTone = () => useContext(ToneContext)
