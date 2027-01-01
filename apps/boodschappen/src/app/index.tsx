import { openApp } from '@mini/shared/lib/apps'
import { haptic } from '@mini/shared/lib/platform'
import { useStable } from '@mini/shared/lib/stable'
import { isDemo } from '@mini/shared/lib/supabase'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { useViewing } from '@mini/shared/lib/viewing'
import { outdated, waiting } from '@mini/shared/shopping/basket'
import { useShopping, useShoppingNotices, type ShoppingItem } from '@mini/shared/shopping/store'
import { useTicking } from '@mini/shared/shopping/ticking'
import { Group, Pill, Quiet, Round, Suggestion } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { useClaudeSheet } from '@mini/shared/ui/ClaudeOption'
import { Bump, shift } from '@mini/shared/ui/motion'
import { NotLoaded } from '@mini/shared/ui/NotLoaded'
import { Screen } from '@mini/shared/ui/Screen'
import { askSignOut } from '@mini/shared/ui/SignOut'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { Waiting } from '@mini/shared/ui/Waiting'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AddSheet } from '../components/AddSheet'
import { ItemRow } from '../components/ItemRow'
import { ItemSheet } from '../components/ItemSheet'
import { OrderSheet } from '../components/OrderSheet'
import { ShareSheet } from '../components/ShareSheet'
import { forgetBasket, useBasket } from '../jumbo/store'

export default function ListScreen() {
  const shop = useShopping()
  useShoppingNotices()
  const { toggle, listed, basket: done } = useTicking(shop)
  const basket = useBasket(shop.householdId)
  const fresh = waiting(shop.items, basket).length + outdated(shop.items, basket).length
  const started = Object.keys(basket).length > 0
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const router = useRouter()
  const { start } = useLocalSearchParams<{ start?: string }>()

  const [adding, setAdding] = useState(false)
  const [ordering, setOrdering] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuId, setMenuId] = useState<string | null>(null)
  const menuItem = shop.items.find((i) => i.id === menuId) ?? null
  const { claudeButton, claudeSheet } = useClaudeSheet()
  useViewing(menuOpen && menuItem ? 'boodschap' : 'lijst', menuOpen ? menuItem?.id : null)

  // Vanuit het snelmenu op het beginscherm of door Claude; de parameter gaat weg zodat het een volgende keer weer werkt
  useEffect(() => {
    if (!start) return
    router.setParams({ start: undefined })
    setMenuOpen(false)
    setAdding(start === 'toevoegen')
    setOrdering(start === 'volgorde')
    setSharing(start === 'delen')
    if (start === 'jumbo') shop.refresh().then(order)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start])

  function openMenu(item: ShoppingItem) {
    haptic('warning')
    setMenuId(item.id)
    setMenuOpen(true)
  }

  function remove(item: ShoppingItem) {
    shop.remove(item.id)
    toastUndo(`${item.name} is verwijderd`, () => shop.insert(item))
  }

  function clearBasket() {
    const items = done
    shop.remove(items.map((i) => i.id))
    haptic()
    toastUndo(`${items.length} ${items.length === 1 ? 'boodschap' : 'boodschappen'} gewist`, () => items.forEach((i) => shop.insert(i)))
  }

  function order() {
    if (!waiting(shop.stored(), basket).length && !Object.keys(basket).length) return toast('Er staat niets op de lijst voor Jumbo.')
    router.push('/jumbo')
  }

  const tick = useStable(toggle)
  const hold = useStable(openMenu)
  const row = (i: ShoppingItem) => <ItemRow key={i.id} item={i} atJumbo={started ? !!basket[i.id] : undefined} onToggle={tick} onHold={hold} />

  const suggestions = shop.suggestions()
  const empty = !listed.length && !shop.loading

  return (
    <Screen
      ground={color.boodschappenGrond}
      fade={color.boodschappenGrond}
      bar={
        <>
          <View>
            <Round label={fresh ? `Zet ${fresh} in je Jumbo-mandje` : 'Bekijk je Jumbo-mandje'} icon="kar" onPress={order} />
            {started && fresh > 0 && (
              <View pointerEvents="none" style={styles.badgePlace}>
                <Bump of={fresh} style={styles.badge}>
                  <Txt size={13} weight={650} style={{ lineHeight: 21 }}>
                    {fresh}
                  </Txt>
                </Bump>
              </View>
            )}
          </View>
          <Pill label="Toevoegen" icon="plus" onPress={() => setAdding(true)} />
          <Round label="Open Recepten" icon="pan" ink={color.recepten} onPress={() => openApp('recepten')} />
        </>
      }
      sheets={
        <>
          <AddSheet open={adding} onClose={() => setAdding(false)} shop={shop} />
          <ItemSheet open={menuOpen && !!menuItem} onClose={() => setMenuOpen(false)} item={menuItem} shop={shop} onRemove={remove} />
          <OrderSheet open={ordering} onClose={() => setOrdering(false)} />
          <ShareSheet open={sharing} onClose={() => setSharing(false)} shop={shop} />
          {claudeSheet}
        </>
      }
    >
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: EDGE, paddingBottom: aboveBar(insets.bottom) + 20, gap: 21 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.head}>
          <Title size={Math.min(38, width * 0.0975)} style={{ flex: 1 }}>
            Boodschappen
          </Title>
          <Bump of={shop.open.length} accessible accessibilityLabel={`${shop.open.length} te halen`} style={styles.count}>
            <Title size={24} style={{ letterSpacing: -0.5 }} accessibilityRole="text">
              {shop.open.length}
            </Title>
          </Bump>
        </View>

        <Waiting count={shop.waiting} />

        {empty && done.length > 0 && (
          <EmptyCard title="Alles ligt in het mandje">
            <Pill pale wide label="Wis de lijst" onPress={clearBasket} />
          </EmptyCard>
        )}
        {empty && !done.length && shop.missing && <NotLoaded title="Je lijst laadt niet" retry={shop.refresh} />}
        {empty && !done.length && !shop.missing && (
          <EmptyCard title="De lijst is leeg" text={suggestions.length > 0 ? 'Dit haal je vaak:' : undefined}>
            {suggestions.length > 0 && (
              <View style={styles.chips}>
                {suggestions.map((s) => (
                  <Suggestion key={s} label={s} fill={color.boodschappenPale} onPress={() => shop.addFromText(s)} />
                ))}
              </View>
            )}
          </EmptyCard>
        )}

        {shop.groupItems(listed).map((g) => (
          <Animated.View key={g.id} layout={shift}>
            <SectionHead title={g.title} ink={color.boodschappenKop} />
            <Group flow>{g.items.map(row)}</Group>
          </Animated.View>
        ))}

        {done.length > 0 && (
          <Animated.View key="mandje" layout={shift}>
            <SectionHead title="In het mandje" ink={color.boodschappenKop}>
              {!empty && <Quiet label="Wis" onPress={clearBasket} />}
            </SectionHead>
            <Group flow>{done.map(row)}</Group>
          </Animated.View>
        )}

        <Animated.View key="onder" layout={shift}>
          <View style={styles.footer}>
            <Quiet label="Volgorde afdelingen" onPress={() => setOrdering(true)} />
            {shop.open.length > 0 && <Quiet label="Deel lijst" icon="deel" onPress={() => setSharing(true)} />}
          </View>
          <View style={{ marginTop: 14 }}>{claudeButton}</View>
          {!isDemo && <Quiet label="Uitloggen" ink={color.faint} onPress={() => askSignOut(forgetBasket)} style={{ alignSelf: 'center' }} />}
        </Animated.View>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  count: { minWidth: 50, height: 50, paddingHorizontal: 12, borderRadius: 25, backgroundColor: color.boodschappen, alignItems: 'center', justifyContent: 'center' },
  badgePlace: { position: 'absolute', top: 5, right: 5 },
  badge: { minWidth: 21, height: 21, paddingHorizontal: 5, borderRadius: 11, backgroundColor: color.boodschappen, alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 9 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
})
