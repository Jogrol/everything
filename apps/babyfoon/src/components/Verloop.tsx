import { Txt } from '@mini/shared/ui/Text'
import { radius } from '@mini/shared/ui/theme'
import { View } from 'react-native'
import type { Kleuren } from '../kleuren'
import { balken, BALKEN, klok } from '../lijn/geluid'

/** De avond tot nu toe: een balkje per stukje tijd, een punt waar het stil was. */
export function Verloop({ minuten, keren, laatst, geluid, begonnen, nu, k }: { minuten: number[]; keren: number; laatst: number | null; geluid: boolean; begonnen: number; nu: number; k: Kleuren }) {
  const rij = balken(minuten)
  return (
    <View style={{ borderRadius: radius.group, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 14, backgroundColor: k.card, boxShadow: k.cardShadow }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Txt weight={550} color={k.ink}>
          {keren ? `${keren} keer geluid` : 'Nog geen geluid'}
        </Txt>
        {(geluid || laatst) && (
          <Txt size={15} color={k.soft}>
            {geluid ? 'nu' : `laatst om ${klok(laatst!)}`}
          </Txt>
        )}
      </View>
      <View style={{ height: 52, marginTop: 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        {Array.from({ length: BALKEN }, (_, i) => {
          const v = rij[i]
          return <View key={i} style={{ width: 6, borderRadius: 3, height: v ? 10 + v * 40 : 5, backgroundColor: v ? k.accent : k.stil, opacity: v === undefined ? 0.35 : 1 }} />
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        <Txt size={14} color={k.soft}>
          {klok(begonnen)}
        </Txt>
        {/* Het eerste halfuur is de rij nog niet vol; dan zou een tijd rechts niet kloppen */}
        {minuten.length >= BALKEN && (
          <Txt size={14} color={k.soft}>
            {klok(nu)}
          </Txt>
        )}
      </View>
    </View>
  )
}
