import { Easing } from 'react-native-reanimated'

/** Huisstijl: één grote kaart, één balk onderin, één kleur per app. */
export const color = {
  ink: '#1B1A17',
  soft: '#66625C',
  line: '#E9E6E2',
  field: '#F2EFEB',
  danger: '#B3261E',
  white: '#FFFFFF',
  boodschappen: '#FFCF33',
  boodschappenGrond: '#FFF4CC',
  recepten: '#D23B26',
  receptenGrond: '#F4F1F0',
}
export const radius = { card: 34, button: 30 }
/** Hoogte van de balk onderin, zonder de systeembalk eronder. */
export const BAR = 92
export const ease = Easing.bezier(0.2, 0.8, 0.2, 1)
