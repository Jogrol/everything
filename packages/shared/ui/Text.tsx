import { Text as RNText, type TextProps } from 'react-native'
import { color } from './theme'

const inter = { 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold' }
export type Weight = keyof typeof inter
export const font = (weight: Weight = 400) => inter[weight]
export const TITLE = 'BricolageTitle'

interface Props extends TextProps {
  size?: number
  weight?: Weight
  color?: string
  /** Cijfers onder elkaar uitlijnen. */
  num?: boolean
}

export function Txt({ size = 16, weight = 400, color: ink = color.ink, num, style, ...rest }: Props) {
  return (
    <RNText
      {...rest}
      style={[
        { fontFamily: font(weight), fontSize: size, lineHeight: Math.round(size * 1.35), color: ink },
        num && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  )
}

export function Title({ size = 30, color: ink = color.ink, style, ...rest }: Omit<Props, 'weight' | 'num'>) {
  return (
    <RNText
      accessibilityRole="header"
      {...rest}
      style={[{ fontFamily: TITLE, fontSize: size, lineHeight: Math.round(size * 1.08), letterSpacing: size * -0.03, color: ink }, style]}
    />
  )
}
