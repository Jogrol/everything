import { centsPer } from '@mini/shared/costs/model'
import { period as periodStore, useCosts } from '@mini/shared/costs/store'
import { useStable } from '@mini/shared/lib/stable'
import { isDemo } from '@mini/shared/lib/supabase'
import { useStore } from '@mini/shared/lib/store'
import { Group, Quiet, Segment } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { useClaudeSheet } from '@mini/shared/ui/ClaudeOption'
import { NotLoaded } from '@mini/shared/ui/NotLoaded'
import { Screen } from '@mini/shared/ui/Screen'
import { askSignOut } from '@mini/shared/ui/SignOut'
import { Title } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bar } from '../components/Bar'
import { CostRow } from '../components/CostRow'
import { CostSheet } from '../components/CostSheet'
import { useEditing } from '../components/useEditing'

type Filter = 'all' | 'fixed' | 'varies'

export default function AllScreen() {
  const { costs, loading, missing, refresh } = useCosts()
  const period = useStore(periodStore)
  const [filter, setFilter] = useState<Filter>('all')
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { sheet, edit, add } = useEditing('alle posten')

  // Claude liet je iets zien
  const { toon, post } = useLocalSearchParams<{ toon?: Filter; post?: string }>()
  const asked = post ? costs.find((c) => c.id === post) : undefined
  useEffect(() => {
    if (!toon) return
    setFilter(toon)
    if (!post) sheet.onClose()
    router.setParams({ toon: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toon])
  useEffect(() => {
    if (!asked) return
    edit(asked)
    router.setParams({ post: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked])

  const { claudeButton, claudeSheet } = useClaudeSheet()

  const open = useStable(edit)
  const shown = useMemo(
    () =>
      costs
        .filter((c) => filter === 'all' || (filter === 'varies') === !!c.variable)
        .sort((a, b) => centsPer(b, period) - centsPer(a, period) || a.name.localeCompare(b.name)),
    [costs, filter, period],
  )

  return (
    <Screen
      ground={color.financienGrond}
      fade={color.financienGrond}
      bar={<Bar label="Terug naar de muur" icon="muur" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} onAdd={() => add()} />}
      sheets={
        <>
          <CostSheet {...sheet} />
          {claudeSheet}
        </>
      }
    >
      <View style={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: 18, gap: 14 }}>
        <Title size={38}>Alle posten</Title>
        <Segment tall options={[['all', 'Alles'], ['fixed', 'Vast'], ['varies', 'Wisselt']]} value={filter} onChange={setFilter} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 4, paddingBottom: aboveBar(insets.bottom) + 20 }} showsVerticalScrollIndicator={false}>
        {shown.length > 0 && (
          <Group flow>
            {shown.map((c) => (
              <CostRow key={c.id} cost={c} period={period} kind onPress={open} />
            ))}
          </Group>
        )}
        {!costs.length && missing && <NotLoaded title="Je kosten laden niet" retry={refresh} />}
        {!shown.length && !loading && !missing && <EmptyCard title={costs.length ? 'Hier staat nog niets' : 'Nog geen kosten'} text="Voeg een post toe, of vraag Claude om je kosten in te vullen." />}
        <View style={{ marginTop: 14 }}>{claudeButton}</View>
        {!isDemo && <Quiet label="Uitloggen" ink={color.faint} onPress={() => askSignOut()} style={{ alignSelf: 'center' }} />}
      </ScrollView>
    </Screen>
  )
}
