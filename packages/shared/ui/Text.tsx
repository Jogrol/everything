import { Text as RNText, type TextProps } from 'react-native'
import { useTone } from './tone'

/** Geist in de vier diktes van het ontwerp. Elke dikte is een eigen bestand, want Android kiest zelf geen tussenmaat. */
export const fonts = {
  Geist400: require('../fonts/Geist400.ttf'),
  Geist500: require('../fonts/Geist500.ttf'),
  Geist550: require('../fonts/Geist550.ttf'),
  Geist650: require('../fonts/Geist650.ttf'),
}
export type Weight = 400 | 500 | 550 | 650
export const font = (weight: Weight = 400) => `Geist${weight}` as keyof typeof fonts

interface Props extends TextProps {
  size?: number
  weight?: Weight
  color?: string
}

export function Txt({ size = 17, weight = 400, color, style, ...rest }: Props) {
  const tone = useTone()
  return (
    <RNText
      {...rest}
      style={[{ fontFamily: font(weight), fontSize: size, lineHeight: Math.round(size * 1.32), letterSpacing: size * -0.012, color: color ?? tone.ink }, style]}
    />
  )
}

/** Titels en bedragen: groot, strak en dicht op elkaar. */
export function Title({ size = 32, color, style, ...rest }: Omit<Props, 'weight'>) {
  const tone = useTone()
  return (
    <RNText
      accessibilityRole="header"
      {...rest}
      style={[{ fontFamily: font(500), fontSize: size, lineHeight: Math.round(size * 1.06), letterSpacing: size * -0.05, color: color ?? tone.ink }, style]}
    />
  )
}
