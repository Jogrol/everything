import { logText } from '@mini/shared/lib/log'
import { haptic } from '@mini/shared/lib/platform'
import { useStore } from '@mini/shared/lib/store'
import { isDemo } from '@mini/shared/lib/supabase'
import { toast } from '@mini/shared/lib/toast'
import { useViewing } from '@mini/shared/lib/viewing'
import { total, type Placed } from '@mini/shared/shopping/basket'
import { useShopping } from '@mini/shared/shopping/store'
import { Group, Pill, Quiet, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Appear } from '@mini/shared/ui/motion'
import { Screen } from '@mini/shared/ui/Screen'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ProductImage } from '../components/ProductImage'
import { ProductSheet, type Target } from '../components/ProductSheet'
import { busy, failure, fill, filling, needsLogin, startLogin, tickOrdered, useBasket } from '../jumbo/store'
import { show, webMode } from '../jumbo/web'
import { euro } from '../money'

/** Het Jumbo-mandje: vult zich met wat nieuw is op de lijst, daarna kun je aanpassen en bestellen. */
export default function JumboScreen() {
  const shop = useShopping()
  const basket = useBasket(shop.householdId)
  const now = useStore(filling)
  const login = useStore(needsLogin)
  const wrong = useStore(failure)
  const changing = useStore(busy)
  const mode = useStore(webMode)
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [target, setTarget] = useState<Target | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [asking, setAsking] = useState(false)

  useViewing('Jumbo-mandje')

  const itemOf = (id: string) => shop.items.find((i) => i.id === id)
  const targetOf = (id: string, title: string): Target => ({ id, name: itemOf(id)?.name ?? title, quantity: itemOf(id)?.quantity ?? null, category: itemOf(id)?.category ?? null })
  const start = () => void fill(shop.stored())
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'))

  // Bij binnenkomst, en weer zodra je bent ingelogd
  useEffect(() => {
    if (!login) start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [login])
  // Wie nu teruggaat, begint de volgende keer gewoon opnieuw
  useEffect(
    () => () => {
      needsLogin.set(false)
      failure.set(null)
    },
    [],
  )

  // Claude laat zien wat er te kiezen valt; zonder id gaat het paneel dicht
  const { kies } = useLocalSearchParams<{ kies?: string }>()
  useEffect(() => {
    if (kies === undefined) return
    router.setParams({ kies: undefined })
    if (shop.items.some((i) => i.id === kies)) setTarget(targetOf(kies, ''))
    setChoosing(!!kies)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kies])

  const before = useRef(mode)
  useEffect(() => {
    if (before.current === 'bestellen' && mode !== 'bestellen') setAsking(true)
    before.current = mode
  }, [mode])

  const order = () => (isDemo ? setAsking(true) : show('bestellen', '/mandje'))

  function ordered() {
    const { count } = tickOrdered(shop)
    setAsking(false)
    haptic('success')
    toast(`${count} ${count === 1 ? 'boodschap' : 'boodschappen'} afgevinkt`)
    back()
  }

  const top = <Round label="Terug naar de lijst" icon="terug" size={22} box={48} fill={color.boodschappenPale} style={{ marginLeft: -4 }} onPress={back} />
  const page = { flexGrow: 1, paddingTop: insets.top + 12, paddingHorizontal: 22, paddingBottom: insets.bottom + 24 }

  if (login) {
    return (
      <Screen ground={color.boodschappenGrond}>
        <ScrollView contentContainerStyle={page}>
          {top}
          <View style={styles.round}>
            <Icon name="kar" size={92} stroke={1} />
          </View>
          <Title size={38} style={{ marginTop: 44 }}>
            Log één keer in bij Jumbo
          </Title>
          <Txt color={color.faint} style={{ marginTop: 16, marginBottom: 24 }}>
            Daarna zet één tik je hele lijst in je mandje. Je logt in op de site van Jumbo zelf; deze app bewaart je wachtwoord niet.
          </Txt>
          <View style={{ flexGrow: 1 }} />
          <Pill wide label="Naar inloggen bij Jumbo" onPress={startLogin} />
        </ScrollView>
      </Screen>
    )
  }

  if (wrong) {
    return (
      <Screen ground={color.boodschappenGrond}>
        <ScrollView contentContainerStyle={page}>
          {top}
          <View style={{ flexGrow: 1 }} />
          <Title size={38}>Jumbo reageert niet</Title>
          <Txt color={color.faint} style={{ marginTop: 16 }}>
            {wrong.half
              ? 'Misschien ligt er al iets in je mandje. Kijk dat even na voordat je het opnieuw probeert.'
              : 'Er is niets in je mandje gezet. Je lijst staat hier nog precies zo.'}
          </Txt>
          <Txt size={14} color={color.faint} selectable style={{ marginTop: 10, marginBottom: 30 }}>
            Melding: {wrong.detail}
          </Txt>
          <View style={{ gap: 10 }}>
            <Pill wide label="Probeer opnieuw" onPress={start} />
            {wrong.half ? (
              <Pill pale wide fill={color.boodschappenPale} label="Bekijk mandje bij Jumbo" onPress={() => show('bestellen', '/mandje')} />
            ) : (
              <Pill pale wide fill={color.boodschappenPale} label="Terug naar de lijst" onPress={back} />
            )}
            <Quiet label="Deel logboek" icon="deel" ink={color.faint} onPress={() => void Share.share({ message: logText() })} style={{ alignSelf: 'center' }} />
          </View>
        </ScrollView>
      </Screen>
    )
  }

  const open = (t: Target, placed: Placed | null) => {
    // Door de site zelf toegevoegd: alleen daar aan te passen
    if (placed && !placed.lineId) return changing ? undefined : show('bestellen', '/mandje')
    setTarget(t)
    setChoosing(true)
  }
  const placed = Object.entries({ ...basket, ...now?.found }).filter((e): e is [string, Placed] => !!e[1])
  const missing = shop.open.filter((i) => basket[i.id] === null || now?.found[i.id] === null)
  const pending = now ? now.ids.filter((id) => !(id in now.found)) : []
  const count = Object.values(basket).filter(Boolean).length

  return (
    <Screen
      ground={color.boodschappenGrond}
      fade={count && !now ? color.boodschappenGrond : undefined}
      bar={count && !now ? <Pill label="Bestel bij Jumbo" icon="kar" disabled={changing} onPress={order} /> : undefined}
      sheets={
        <>
          <ProductSheet open={choosing} target={target} onClose={() => setChoosing(false)} />
          <Sheet
            open={asking}
            onClose={() => setAsking(false)}
            title="Heb je besteld?"
            footer={
              <>
                <Pill pale label="Nog niet" onPress={() => setAsking(false)} />
                <Pill label="Ja, vink af" icon="vink" onPress={ordered} />
              </>
            }
          >
            <Txt color={color.faint}>Dan vink ik af wat in je bestelling zit. De rest blijft op je lijst.</Txt>
          </Sheet>
        </>
      }
    >
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: EDGE, paddingBottom: aboveBar(insets.bottom) + 20, gap: 22 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 4 }}>
          {top}
          <View accessibilityLiveRegion="polite" style={{ marginTop: 20, gap: 8 }}>
            <Title size={38}>{now ? (now.ids.length ? 'Je mandje vult zich' : 'Je mandje wordt bijgewerkt') : count ? `${count} in je mandje` : 'Je mandje is leeg'}</Title>
            {now ? <Txt color={color.faint}>{pending.length ? `Nog ${pending.length} te gaan` : 'Bijna klaar'}</Txt> : count > 0 && <Txt color={color.faint}>Samen {euro(total(basket))}</Txt>}
          </View>
        </View>

        {missing.length > 0 && (
          <Group flow>
            {missing.map((i) => (
              <Row key={i.id} image={<ProductImage icon="zoek" />} title={i.name} sub="Niet in je mandje, kies zelf" end={<Icon name="door" size={20} />} disabled={!!now || changing} onPress={() => open(targetOf(i.id, i.name), null)} />
            ))}
          </Group>
        )}
        {placed.length + pending.length > 0 && (
          <Group flow>
            {placed.map(([id, p]) => (
              <Row
                key={id}
                image={<ProductImage key={p.image} uri={p.image} />}
                title={p.title}
                sub={p.size ?? itemOf(id)?.name}
                disabled={!!now}
                onPress={() => open(targetOf(id, p.title), p)}
                end={
                  <Appear style={{ alignItems: 'flex-end' }}>
                    {p.cents !== null && (
                      <Txt size={16} weight={550}>
                        {euro(p.cents * p.count)}
                      </Txt>
                    )}
                    {p.count > 1 && (
                      <Txt size={14} color={color.faint}>
                        {p.count} stuks
                      </Txt>
                    )}
                  </Appear>
                }
              />
            ))}
            {pending.map((id) => (
              <Row key={id} image={<ProductImage icon={null} />} title={itemOf(id)?.name ?? ''} ink={color.faint} disabled />
            ))}
          </Group>
        )}
        {!now && count > 0 && <Quiet label="Ik heb al besteld" style={{ alignSelf: 'center' }} onPress={() => setAsking(true)} />}
      </ScrollView>
    </Screen>
  )
}

function Row({ image, title, sub, end, ink, disabled, onPress }: { image: ReactNode; title: string; sub?: string | null; end?: ReactNode; ink?: string; disabled?: boolean; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.paper }]}>
      {image}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight={550} color={ink}>
          {title}
        </Txt>
        {!!sub && (
          <Txt size={14} color={color.faint}>
            {sub}
          </Txt>
        )}
      </View>
      {end}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  round: { alignSelf: 'center', marginTop: 44, width: 176, height: 176, borderRadius: 88, alignItems: 'center', justifyContent: 'center', backgroundColor: color.boodschappen },
  row: { minHeight: 76, paddingVertical: 10, paddingLeft: 12, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 13 },
})
