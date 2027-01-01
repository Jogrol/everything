import { SvgXml } from 'react-native-svg'

export function Accu({ vol, kleur }: { vol: number; kleur: string }) {
  const breed = Math.max(1.5, (Math.min(100, vol) / 100) * 14.4)
  return (
    <SvgXml
      width={25}
      height={13}
      xml={`<svg viewBox="0 0 25 13" fill="none"><rect x=".75" y=".75" width="20" height="11.5" rx="3.5" stroke="${kleur}" stroke-width="1.3"/><rect x="3.2" y="3.2" width="${breed}" height="6.6" rx="1.5" fill="${kleur}"/><path d="M23.2 4.5v4" stroke="${kleur}" stroke-width="1.6" stroke-linecap="round"/></svg>`}
    />
  )
}
