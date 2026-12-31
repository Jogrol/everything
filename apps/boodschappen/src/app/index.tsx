import { openApp } from '@mini/shared/lib/apps'
import { haptic } from '@mini/shared/lib/platform'
import { signOut } from '@mini/shared/lib/session'
import { isDemo } from '@mini/shared/lib/supabase'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { openInJumbo } from '@mini/shared/shopping/jumbo'
import { useShopping, useShoppingNotices, type ShoppingItem } from '@mini/shared/shopping/store'
import { useTicking } from '@mini/shared/shopping/ticking'
import { Group, Pill, Quiet, Round, Suggestion } from '@mini/shared/ui/Buttons'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AddSheet } from '../components/AddSheet'
import { ItemRow } from '../components/ItemRow'
import { ItemSheet } from '../components/ItemSheet'
import { OrderSheet } from '../components/OrderSheet'
import { ShareSheet } from '../components/ShareSheet'

export default function ListScreen() {
  const shop = useShopping()
  useShoppingNotices()
  const { toggle, listed, basket } = useTicking(shop)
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
    toastUndo(`${item.name} is verwijderd`, () => shop.insert(item))
  }

  function clearBasket() {
    const items = basket
    shop.remove(items.map((i) => i.id))
    haptic()
    toastUndo(`${items.length} ${items.length === 1 ? 'boodschap' : 'boodschappen'} gewist`, () => items.forEach((i) => shop.insert(i)))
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

  const row = (i: ShoppingItem) => <ItemRow key={i.id} item={i} onToggle={() => toggle(i)} onHold={() => openMenu(i)} />

  const suggestions = shop.suggestions()
  const empty = !listed.length && !shop.loading

  return (
    <Screen
      ground={color.boodschappenGrond}
      fade={color.boodschappenGrond}
      bar={
        <>
          <Round label="Bestel bij Jumbo" icon="kar" onPress={order} />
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
          <View accessible accessibilityLabel={`${shop.open.length} te halen`} style={styles.count}>
            <Title size={24} style={{ letterSpacing: -0.5 }} accessibilityRole="text">
              {shop.open.length}
            </Title>
          </View>
        </View>

        {empty && basket.length > 0 && (
          <View style={styles.card}>
            <Title size={40} style={{ marginTop: 4, marginBottom: 24 }}>
              Alles ligt in het mandje
            </Title>
            <View style={{ flexDirection: 'row' }}>
              <Pill pale label="Wis de lijst" onPress={clearBasket} />
            </View>
          </View>
        )}
        {empty && !basket.length && (
          <View style={styles.card}>
            <Title size={38}>De lijst is leeg</Title>
            {suggestions.length > 0 && (
              <>
                <Txt size={19} weight={500} style={{ marginTop: 12, marginBottom: 20 }}>
                  Dit haal je vaak:
                </Txt>
                <View style={styles.chips}>
                  {suggestions.map((s) => (
                    <Suggestion key={s} label={s} fill="#F3F1E8" onPress={() => shop.addFromText(s)} />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {shop.groupItems(listed).map((g) => (
          <View key={g.id}>
            <Head title={g.title} />
            <Group>{g.items.map(row)}</Group>
          </View>
        ))}

        {basket.length > 0 && (
          <View>
            <Head title="In het mandje">{!empty && <Quiet label="Wis" onPress={clearBasket} />}</Head>
            <Group>{basket.map(row)}</Group>
          </View>
        )}

        <View>
          <View style={styles.footer}>
            <Quiet label="Volgorde afdelingen" onPress={() => setOrdering(true)} />
            {shop.open.length > 0 && <Quiet label="Deel lijst" icon="deel" onPress={() => setSharing(true)} />}
          </View>
          {!isDemo && <Quiet label="Uitloggen" ink={color.faint} onPress={signOut} style={{ alignSelf: 'center', marginTop: 14 }} />}
        </View>
      </ScrollView>
    </Screen>
  )
}

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt size={15} weight={550} color="#6A5B2C" accessibilityRole="header" style={{ flex: 1 }}>
        {title}
      </Txt>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  count: { minWidth: 50, height: 50, paddingHorizontal: 12, borderRadius: 25, backgroundColor: color.boodschappen, alignItems: 'center', justifyContent: 'center' },
  card: { paddingTop: 24, paddingHorizontal: 20, paddingBottom: 24, borderRadius: radius.card, backgroundColor: color.white, boxShadow: shadow.card },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 9 },
  section: { minHeight: 30, marginHorizontal: 6, marginBottom: 7, flexDirection: 'row', alignItems: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
})
