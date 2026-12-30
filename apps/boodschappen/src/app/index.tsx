import { openApp } from '@mini/shared/lib/apps'
import { haptic } from '@mini/shared/lib/platform'
import { signOut } from '@mini/shared/lib/session'
import { isDemo } from '@mini/shared/lib/supabase'
import { toast } from '@mini/shared/lib/toast'
import { openInJumbo } from '@mini/shared/shopping/jumbo'
import { useShopping, type ShoppingItem } from '@mini/shared/shopping/store'
import { useTicking } from '@mini/shared/shopping/ticking'
import { Pill, Quiet, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { BAR, color, radius } from '@mini/shared/ui/theme'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AddSheet } from '../components/AddSheet'
import { ItemRow } from '../components/ItemRow'
import { ItemSheet } from '../components/ItemSheet'
import { OrderSheet } from '../components/OrderSheet'

export default function ListScreen() {
  const shop = useShopping()
  const { toggle, listed, basket } = useTicking(shop)
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const router = useRouter()
  const { start } = useLocalSearchParams<{ start?: string }>()

  const [adding, setAdding] = useState(false)
  const [ordering, setOrdering] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuId, setMenuId] = useState<string | null>(null)
  const menuItem = shop.items.find((i) => i.id === menuId) ?? null

  // Vanuit het snelmenu op het beginscherm; de parameter gaat weg zodat het een volgende keer weer werkt
  useEffect(() => {
    if (!start) return
    router.setParams({ start: undefined })
    if (start === 'toevoegen') setAdding(true)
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
    toast(`${item.name} verwijderd`, { label: 'Herstel', run: () => shop.insert(item) }, 6000)
  }

  function clearBasket() {
    const items = basket
    shop.remove(items.map((i) => i.id))
    haptic()
    toast(`${items.length} ${items.length === 1 ? 'boodschap' : 'boodschappen'} gewist`, { label: 'Herstel', run: () => items.forEach((i) => shop.insert(i)) }, 6000)
  }

  async function order() {
    if (isDemo) return toast('Bestellen werkt niet met voorbeeldgegevens.')
    if (!shop.stored().some((i) => !i.checked && !i.not_at_jumbo)) return toast('Er staat niets op de lijst voor Jumbo.')
    try {
      await openInJumbo(shop.householdId)
    } catch {
      toast('Jumbo kon niet worden geopend.')
    }
  }

  async function share() {
    const lines = shop.groupItems(shop.open).flatMap((g) => g.items.map((i) => `• ${i.name}${i.quantity ? ` (${i.quantity})` : ''}`))
    try {
      await Share.share({ message: `Boodschappen\n${lines.join('\n')}` })
    } catch {
      toast('Delen lukte niet.')
    }
  }

  const row = (i: ShoppingItem) => <ItemRow key={i.id} item={i} onToggle={() => toggle(i)} onHold={() => openMenu(i)} />

  return (
    <Screen
      bar={
        <>
          <Round label="Bestel bij Jumbo" icon="kar" onPress={order} />
          <Pill label="Toevoegen" icon="plus" onPress={() => setAdding(true)} />
          <Round label="Open Recepten" icon="pan" ink={color.white} style={{ backgroundColor: color.recepten }} onPress={() => openApp('recepten')} />
        </>
      }
      sheets={
        <>
          <AddSheet open={adding} onClose={() => setAdding(false)} shop={shop} />
          <ItemSheet open={menuOpen && !!menuItem} onClose={() => setMenuOpen(false)} item={menuItem} shop={shop} onRemove={remove} />
          <OrderSheet open={ordering} onClose={() => setOrdering(false)} />
        </>
      }
    >
      <View style={{ flex: 1, padding: 14, paddingTop: insets.top + 14, paddingBottom: BAR + insets.bottom, backgroundColor: color.boodschappenGrond }}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1 }}>
                <Title size={Math.max(32, Math.min(40, width * 0.102))}>Boodschappen</Title>
                {shop.open.length > 0 && (
                  <Txt size={17} weight={500} style={{ marginTop: 4 }}>
                    {shop.open.length} te halen
                  </Txt>
                )}
              </View>
              {shop.open.length > 0 && (
                <Pressable accessibilityRole="button" accessibilityLabel="Deel lijst" onPress={share} style={styles.share}>
                  <Icon name="deel" />
                </Pressable>
              )}
            </View>

            {shop.groupItems(listed).map((g) => (
              <View key={g.id} style={{ marginTop: 24 }}>
                <Txt size={15} weight={700} accessibilityRole="header" style={{ marginBottom: 7 }}>
                  {g.title}
                </Txt>
                {g.items.map(row)}
              </View>
            ))}

            {!listed.length && !shop.loading && (
              <Title size={30} style={{ marginVertical: 60 }}>
                {basket.length ? 'Alles ligt in het mandje.' : 'De lijst is leeg.'}
              </Title>
            )}

            {basket.length > 0 && (
              <View style={{ marginTop: 24 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Txt size={15} weight={700} accessibilityRole="header" style={{ flex: 1 }}>
                    In het mandje
                  </Txt>
                  <Quiet label="Wis" onPress={clearBasket} />
                </View>
                {basket.map(row)}
              </View>
            )}

            <View style={styles.footer}>
              <Quiet size={15} label="Volgorde afdelingen" onPress={() => setOrdering(true)} />
              {!isDemo && <Quiet size={15} label="Uitloggen" onPress={signOut} />}
            </View>
          </ScrollView>
        </View>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: radius.card, overflow: 'hidden', backgroundColor: color.boodschappen },
  list: { paddingTop: 24, paddingHorizontal: 22, paddingBottom: 20 },
  share: { width: 48, height: 48, marginTop: -8, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 36 },
})
