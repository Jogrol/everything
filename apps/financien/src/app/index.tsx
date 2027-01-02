import { money, sum } from '@mini/shared/costs/model'
import { period as periodStore, useCostNotices, useCosts } from '@mini/shared/costs/store'
import { blocks, wall, type Placed } from '@mini/shared/costs/wall'
import { useStore } from '@mini/shared/lib/store'
import { currentToast } from '@mini/shared/lib/toast'
import { Segment } from '@mini/shared/ui/Buttons'
import { Appear, shift, Tap } from '@mini/shared/ui/motion'
import { useOrigin } from '@mini/shared/ui/Opening'
import { NotLoaded } from '@mini/shared/ui/NotLoaded'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, radius } from '@mini/shared/ui/theme'
import { TOAST_HEIGHT } from '@mini/shared/ui/ToastHost'
import { useFrame } from '@mini/shared/ui/useFrame'
import { LinearGradient } from 'expo-linear-gradient'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Amount } from '../components/Amount'
import { Bar } from '../components/Bar'
import { CostSheet } from '../components/CostSheet'
import { useEditing } from '../components/useEditing'
import { groundOf, inkOf } from '../view'

const SIDE = 20
/** Hoogte van alles boven de muur. */
const HEAD = 167

/** De muur: elke soort kosten een blok, zo groot als het bedrag. */
export default function WallScreen() {
  const { costs, loading, missing, refresh } = useCosts()
  useCostNotices()
  const period = useStore(periodStore)
  const toast = useStore(currentToast)
  const router = useRouter()
  const { start } = useLocalSearchParams<{ start?: string }>()
  const { width, height } = useFrame()
  const insets = useSafeAreaInsets()
  const { sheet, add } = useEditing('overzicht')

  useEffect(() => {
    if (!start) return
    router.setParams({ start: undefined })
    if (start === 'toevoegen') add()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start])

  const top = insets.top + 16
  // Een melding mag het bedrag dat net veranderde niet bedekken
  const bottom = aboveBar(insets.bottom) + 8 + (toast ? TOAST_HEIGHT + 4 : 0)
  const inner = width - 2 * SIDE
  const room = height - top - HEAD - 24 - bottom
  const total = sum(costs, period)
  const varies = sum(costs.filter((c) => c.variable), period)
  const rows = wall(blocks(costs, period), inner, room)

  return (
    <Screen
      ground={color.financienGrond}
      bar={<Bar label="Alle posten" icon="posten" onPress={() => router.push('/alle')} onAdd={() => add()} />}
      sheets={<CostSheet {...sheet} />}
    >
      <View style={{ paddingTop: top, paddingHorizontal: SIDE }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt weight={550} color={color.soft}>
            Samen {period === 'year' ? 'per jaar' : 'per maand'}
          </Txt>
          <Segment fit options={[['month', 'Maand'], ['year', 'Jaar']]} value={period} onChange={periodStore.set} />
        </View>
        {/* Nul euro is ook een antwoord; als we het niet weten staat er niets */}
        {!missing && (
          <>
            <View style={{ height: 78, marginTop: 14, justifyContent: 'center' }}>
              <Amount cents={total} size={74} room={inner} />
            </View>
            <Txt size={16} color={color.soft} style={{ marginTop: 8 }}>
              {money(total - varies)} vast, {money(varies)} wisselt
            </Txt>
          </>
        )}
      </View>

      <View style={[styles.wall, { bottom }]}>
        {rows.map((row, i) => (
          <Appear key={i} n={i} style={styles.row}>
            {row.map((b) => (
              <Block key={b.id} block={b} big={row.length === 1} onPress={() => router.push(`/blok/${b.id}`)} />
            ))}
          </Appear>
        ))}
        {!costs.length && missing && <NotLoaded title="Je kosten laden niet" retry={refresh} />}
        {!costs.length && !loading && !missing && <Empty height={room} />}
      </View>
    </Screen>
  )
}

function Block({ block, big, onPress }: { block: Placed; big: boolean; onPress: () => void }) {
  const { id, title, total, width, height } = block
  const roomy = width > 100 && height > 96
  const ink = inkOf(id)
  const { ref, part, from } = useOrigin(radius.group, { color: groundOf(id) })
  return (
    <Animated.View layout={shift} style={{ width, height }}>
      <Tap ref={ref} accessibilityRole="button" accessibilityLabel={`${title}, ${money(total)}`} onPress={() => from(onPress)} style={[styles.block, { backgroundColor: groundOf(id) }, roomy ? styles.roomy : styles.tight]}>
        <LinearGradient pointerEvents="none" colors={['#FFFFFF14', '#FFFFFF00']} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />
        <View ref={part('titel')} collapsable={false} style={styles.fit}>
          <Txt size={roomy ? 17 : 14} weight={550} color={ink} numberOfLines={1}>
            {title}
          </Txt>
        </View>
        <View ref={part('bedrag')} collapsable={false} style={styles.fit}>
          <Title accessibilityRole="text" size={roomy ? (big ? 38 : 26) : 15} color={ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ letterSpacing: roomy ? -1.2 : -0.5, lineHeight: roomy ? (big ? 44 : 30) : 19 }}>
            {money(total)}
          </Title>
        </View>
      </Tap>
    </Animated.View>
  )
}

function Empty({ height }: { height: number }) {
  const small = Math.min(88, height * 0.2)
  return (
    <>
      <View style={styles.row}>
        <View style={[styles.blank, { flex: 1.4, height: small }]} />
        <View style={[styles.blank, { flex: 1, height: small }]} />
      </View>
      <View style={[styles.blank, styles.message, { height: Math.min(350, height - small - 13) }]}>
        <Title size={40}>Nog geen kosten</Title>
        <Txt weight={500} style={{ lineHeight: 24 }}>
          Voeg je eerste post toe, of vraag Claude om je kosten in te vullen. Elke post wordt een blok.
        </Txt>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  wall: { position: 'absolute', left: SIDE, right: SIDE, gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  block: { flex: 1, borderRadius: radius.group, overflow: 'hidden' },
  roomy: { paddingTop: 15, paddingBottom: 13, paddingHorizontal: 18, justifyContent: 'space-between' },
  tight: { alignItems: 'center', justifyContent: 'center' },
  /** Zo breed als de tekst, want die reist mee naar het open blok. */
  fit: { alignSelf: 'flex-start', maxWidth: '100%' },
  blank: { borderRadius: radius.group, backgroundColor: color.financienPale },
  message: { marginTop: 7, paddingVertical: 24, paddingHorizontal: 22, justifyContent: 'space-between' },
})
