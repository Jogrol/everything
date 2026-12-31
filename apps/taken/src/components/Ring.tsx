import { color } from '@mini/shared/ui/theme'
import Svg, { Circle, Path } from 'react-native-svg'

const R = 12.5
const ROUND = 2 * Math.PI * R

/** Het rondje van een taak: het vult zich met de stappen die klaar zijn. `share` ontbreekt bij een taak zonder stappen. */
export function Ring({ on, share }: { on: boolean; share?: number }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      <Circle cx={14} cy={14} r={R} fill={on ? color.taken : 'none'} stroke={on ? color.taken : share === undefined ? '#7A8CAB' : '#A9B7CD'} strokeWidth={1.8} />
      {!on && !!share && (
        <Circle cx={14} cy={14} r={R} stroke={color.taken} strokeWidth={2.6} strokeLinecap="round" strokeDasharray={[share * ROUND, ROUND]} transform="rotate(-90 14 14)" />
      )}
      {on && <Path d="m8.7 14.4 3.6 3.6 7.2-7.6" stroke={color.white} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  )
}
