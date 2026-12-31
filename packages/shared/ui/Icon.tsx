import { SvgXml } from 'react-native-svg'
import { icons, type IconName } from './icons'
import { color } from './theme'

export function Icon({ name, size = 24, stroke = 1.6, color: ink = color.ink }: { name: IconName; size?: number; stroke?: number; color?: string }) {
  return (
    <SvgXml
      xml={`<svg viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`}
      width={size}
      height={size}
    />
  )
}
