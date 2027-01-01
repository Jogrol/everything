import { Txt } from '@mini/shared/ui/Text'
import { Option } from '@mini/shared/ui/Buttons'
import { color } from '@mini/shared/ui/theme'
import type { Kaart } from '../kaarten'
import { Beeld } from './Kaart'

/** Een kaart als regel in een lijst, met zijn foto ervoor. */
export function Regel({ kaart, sub, rechts, onPress }: { kaart: Kaart; sub: string; rechts?: string; onPress: () => void }) {
  return (
    <Option
      label={kaart.titel}
      sub={sub}
      lines={2}
      height={76}
      style={{ paddingLeft: 10 }}
      left={<Beeld kaart={kaart} style={{ width: 58, height: 58, borderRadius: 16, backgroundColor: color.pale }} accessible={false} />}
      right={
        rechts ? (
          <Txt size={15} weight={550} color={color.doekInkt} style={{ textAlign: 'right' }}>
            {rechts}
          </Txt>
        ) : undefined
      }
      onPress={onPress}
    />
  )
}
