import { Txt } from '@mini/shared/ui/Text'
import { useOrigin } from '@mini/shared/ui/Opening'
import { color } from '@mini/shared/ui/theme'
import { useStore } from '@mini/shared/lib/store'
import { useRouter } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { leesSpoor, sporen } from '../garmin/opslag'
import { zorgSpoor } from '../garmin/sync'
import type { Sport } from '../garmin/vormen'
import { glief } from '../reken/teken'
import { maatVan, sportNaam } from '../reken/tekst'
import { Getal } from './Basis'

/** De route als tekeningetje, of de hartslag als er geen route is. Haalt zelf op wat er nog niet staat. */
export function Glief({ id, maat }: { id: number; maat: number }) {
  const spoor = useStore(sporen)[id]
  useEffect(() => {
    if (leesSpoor(id) === undefined) void zorgSpoor(id)
  }, [id])
  const d = useMemo(() => (spoor ? glief(spoor) : ''), [spoor])
  return (
    <Svg width={maat} height={maat} viewBox="0 0 100 100" fill="none">
      {!!d && <Path d={d} stroke={color.polsslag} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />}
    </Svg>
  )
}

export function SportRij({ sport, sub }: { sport: Sport; sub: string }) {
  const router = useRouter()
  const { ref, part, from } = useOrigin(0, { color: color.white })
  const { g, e } = maatVan(sport)
  const naam = sportNaam(sport)
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={`${naam}, ${sub}, ${g} ${e}`}
      onPress={() => from(() => router.push(`/loop/${sport.id}`))}
      style={({ pressed }) => [{ minHeight: 78, paddingVertical: 9, paddingLeft: 12, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }, pressed && { backgroundColor: color.paper }]}
    >
      <View ref={part('route')} collapsable={false}>
        <Glief id={sport.id} maat={54} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View ref={part('titel', { size: 17 })} collapsable={false}>
          <Txt weight={550} numberOfLines={1}>
            {naam}
          </Txt>
        </View>
        <Txt size={15} color={color.faint} numberOfLines={1} style={{ marginTop: 1 }}>
          {sub}
        </Txt>
      </View>
      <View ref={part('getal', { size: 24 })} collapsable={false}>
        <Getal w={g} e={e} size={24} />
      </View>
    </Pressable>
  )
}
