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
  /** Rand van een leeg vakje en een schakelaar die uit staat: 3 op 1 op wit. */
  off: '#8A8F93',
  /** Waar je typt. */
  focus: '#6B9C88',
  /** Knop die op een gekleurde kaart ligt. */
  glass: '#FFFFFFB8',
  /** Het scherm achter een paneel. */
  veil: '#17191B52',
  boodschappen: '#F0C552',
  boodschappenGrond: '#FBF8EF',
  /** Leesbaar geel: lijnen en tekst op een lichte grond. */
  boodschappenInkt: '#8A6500',
  boodschappenKop: '#6A5B2C',
  boodschappenRand: '#A8934A',
  boodschappenPale: '#F1ECDB',
  recepten: '#A63D29',
  receptenGrond: '#FFFFFF',
  receptenInkt: '#98402D',
  financien: '#1D4A3C',
  financienGrond: '#F8F9F8',
  financienPale: '#E6ECE9',
  taken: '#2F4A73',
  takenGrond: '#F5F7FA',
  takenKop: '#45556F',
  takenRand: '#7A8CAB',
  babyfoon: '#6B4263',
  babyfoonGrond: '#F8F5F7',
  polsslag: '#0B6E78',
  polsslagGrond: '#F4F7F7',
  /** Spoor achter een balkje, en vlakken zonder nadruk. */
  polsslagPale: '#DCE7E8',
  /** Van diep naar licht, voor fasen en zones. De laatste alleen voor wakker liggen. */
  polsslagDiep: '#0A4A51',
  polsslagMidden: '#4E949C',
  polsslagZacht: '#8DB9BE',
  polsslagLicht: '#BDD6D9',
  polsslagWakker: '#DFA66B',
  doek: '#EEA3B4',
  doekGrond: '#FBF6F7',
  /** Leesbaar roze: tekst op een lichte grond. */
  doekInkt: '#9A3352',
  podcasts: '#B9D18C',
  podcastsGrond: '#F7F9F2',
  /** Leesbaar groen op een lichte grond. */
  podcastsInkt: '#4F6B22',
  podcastsPale: '#EAF1DA',
  agenda: '#9CC3DC',
  agendaGrond: '#F5F8FA',
  /** Leesbaar blauw: tekst op een lichte grond, en blokken op de gekozen dag. */
  agendaInkt: '#2B5F7D',
  agendaBlok: '#4F87A8',
  agendaPale: '#E3ECF2',
  landjepik: '#9CC3DC',
  landjepikGrond: '#F4F8FA',
  /** Leesbaar lichtblauw: de meter en de bal op het land. */
  landjepikInkt: '#2E6484',
  landjepikPale: '#DFE9EF',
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
