import { SvgXml } from 'react-native-svg'
import { drawing, isSolid, type IconName } from './icons'
import { useTone } from './tone'

export function Icon({ name, size = 24, stroke = 1.6, color }: { name: IconName; size?: number; stroke?: number; color?: string }) {
  const tone = useTone()
  const ink = color ?? tone.ink
  const paint = isSolid(name) ? `fill="${ink}"` : `fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"`
  return <SvgXml xml={`<svg viewBox="0 0 24 24" ${paint}>${drawing(name)}</svg>`} width={size} height={size} />
}
