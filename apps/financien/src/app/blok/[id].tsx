import { period as periodStore, useCosts } from '@mini/shared/costs/store'
import { categoryOf } from '@mini/shared/costs/model'
import { blocks } from '@mini/shared/costs/wall'
import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { Arrive, PullList, Shared, useOpening } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { LinearGradient } from 'expo-linear-gradient'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Amount } from '../../components/Amount'
import { Bar } from '../../components/Bar'
import { CostRow } from '../../components/CostRow'
import { CostSheet } from '../../components/CostSheet'
import { useEditing } from '../../components/useEditing'
import { groundOf, inkOf } from '../../view'

/** Een blok van de muur, open: de posten erin. */
export default function BlockScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { costs, loading } = useCosts()
  const period = useStore(periodStore)
  const router = useRouter()
  const { width } = useFrame()
  const insets = useSafeAreaInsets()
  const { sheet, edit, add } = useEditing(`soort: ${id}`)

  const all = blocks(costs, period)
  // Een soort die te klein werd zit in Rest
  const block = all.find((b) => b.id === id) ?? all.find((b) => b.costs.some((c) => categoryOf(c) === id))
  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')))
  const gone = !block && !loading
  useEffect(() => {
    if (gone) close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone])

  const open = useStable(edit)
  const ink = block && inkOf(block.id)
  return (
      <Screen opening={opening}
        ground={color.financienGrond}
        bar={<Bar label="Terug naar de muur" icon="neer" onPress={close} onAdd={() => add(block && block.id !== 'rest' ? block.id : undefined)} />}
        sheets={<CostSheet {...sheet} />}
      >
      {block && (
        <View style={[styles.place, { marginTop: insets.top + 14, marginBottom: aboveBar(insets.bottom) + 8 }]}>
          <Arrive rise={0} style={styles.shade} />
          <View style={styles.head}>
            <Shared name="kaart" crop radius={radius.card} bottom={0} style={StyleSheet.absoluteFill}>
              <View style={{ flex: 1, backgroundColor: groundOf(block.id) }}>
                <LinearGradient pointerEvents="none" colors={['#FFFFFF14', '#FFFFFF00']} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
              </View>
            </Shared>
            <Shared name="titel" style={styles.fit}>
              <Txt size={18} weight={550} color={ink}>
                {block.title}
              </Txt>
            </Shared>
            <Shared name="bedrag" style={[styles.fit, { marginTop: 32 }]}>
              <Amount cents={block.total} size={70} ink={ink} room={width - 2 * EDGE - 44} />
            </Shared>
            <Arrive n={4}>
              <Txt size={16} color={ink} style={{ marginTop: 10 }}>
                {period === 'year' ? 'per jaar' : 'per maand'}, {Math.round(block.share * 100)}% van alle kosten
              </Txt>
            </Arrive>
          </View>
          <Arrive n={1} style={styles.list}>
              <PullList
                data={block.costs}
                keyExtractor={(c) => c.id}
                renderItem={({ item }) => <CostRow cost={item} period={period} kind={block.id === 'rest'} onPress={open} />}
                ItemSeparatorComponent={Hair}
                contentContainerStyle={{ paddingVertical: 4 }}
                showsVerticalScrollIndicator={false}
              />
          </Arrive>
        </View>
      )}
    </Screen>
  )
}

const Hair = () => <View style={styles.hair} />

const styles = StyleSheet.create({
  place: { flex: 1, marginHorizontal: EDGE },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: radius.card, backgroundColor: color.white, boxShadow: shadow.card },
  list: { flex: 1, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card, overflow: 'hidden' },
  fit: { alignSelf: 'flex-start' },
  head: { paddingTop: 24, paddingHorizontal: 22, paddingBottom: 24 },
  hair: { height: 1, marginHorizontal: 4, backgroundColor: color.line },
})
