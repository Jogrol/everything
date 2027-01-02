import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { useViewing } from '@mini/shared/lib/viewing'
import { useRecipeNotices, useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { BarRound } from '@mini/shared/ui/Bar'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { useOrigin } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useFocusEffect, useRouter } from 'expo-router'
import { memo, useCallback, useRef, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { Dish, Photo, usePhoto } from '../components/DishImage'
import { EmptyState } from '../components/EmptyState'
import { ListButton } from '../components/ListButton'
import { ShopSheet } from '../components/ShopSheet'
import { Tabs, TABS } from '../components/Tabs'
import { frontId, groundOf, kind, titleSize } from '../view'

/** Tekst en knoppen onderin de kaart, met de marge eronder. */
const FOOT = 262

/** De stapel: elk recept een kaart. Vegen of met de pijlen naar het volgende. */
export default function DeckScreen() {
  const { all, byId, loading, missing, refresh } = useRecipes()
  const router = useRouter()
  const { width, height } = useFrame()
  const insets = useSafeAreaInsets()
  const [shopping, setShopping] = useState(false)
  const deck = useRef<FlatList<Recipe>>(null)
  useRecipeNotices((added) => frontId.set(added.id))

  const front = byId(useStore(frontId)) ?? all[0] ?? null
  useViewing('kaart', front?.id)
  const card = { width: width - 2 * EDGE, height: height - insets.top - TABS - aboveBar(insets.bottom) }
  const place = Math.max(0, all.findIndex((r) => r.id === front?.id))
  const latest = useRef(place)
  latest.current = place

  // Terug uit Alles of een recept: leg wat je het laatst bekeek vooraan
  useFocusEffect(useCallback(() => deck.current?.scrollToOffset({ offset: latest.current * width, animated: false }), [width]))

  function go(by: 1 | -1) {
    const next = (latest.current + by + all.length) % all.length
    // Van het laatste naar het eerste niet langs alles heen schuiven
    deck.current?.scrollToOffset({ offset: next * width, animated: Math.abs(next - latest.current) === 1 })
  }

  const open = useStable((r: Recipe) => router.push(`/r/${r.id}`))
  const step = useStable(go)
  const scroll = useSharedValue(place * width)
  const show = (at: number) => all[at] && frontId.set(all[at].id)
  const nearest = useSharedValue(place)
  const onScroll = useAnimatedScrollHandler((e) => {
    scroll.set(e.contentOffset.x)
    const at = Math.round(e.contentOffset.x / width)
    if (at === nearest.get()) return
    nearest.set(at)
    scheduleOnRN(show, at)
  })

  return (
    <Screen
      ground={color.receptenGrond}
      toastLift={all.length ? FOOT - 6 : 0}
      bar={
        <>
          <BarRound place="links" label="Alle recepten" icon="raster" onPress={() => router.push('/alle')} />
          <Pill label="Zet op de lijst" icon="plus" disabled={!front?.ingredients.length} onPress={() => setShopping(true)} />
          <ListButton />
        </>
      }
      sheets={front && <ShopSheet open={shopping} onClose={() => setShopping(false)} recipe={front} />}
    >
      <Tabs at="mijn" />
      <Animated.FlatList
        ref={deck}
        horizontal
        pagingEnabled
        data={all}
        keyExtractor={(r) => r.id}
        style={{ marginTop: 12, height: card.height, flexGrow: 0 }}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={2}
        windowSize={5}
        initialScrollIndex={place || undefined}
        getItemLayout={(_, index) => ({ length: width, offset: index * width, index })}
        scrollEventThrottle={16}
        onScroll={onScroll}
        renderItem={({ item, index }) => (
          <View style={{ width, alignItems: 'center' }}>
            <Card recipe={item} {...card} scroll={scroll} at={index * width} step={width} place={`${index + 1} van ${all.length}`} onPress={open} onGo={all.length > 1 ? step : null} />
          </View>
        )}
      />
      {!all.length && !loading && <EmptyState top={TABS} retry={missing ? refresh : undefined} />}
    </Screen>
  )
}

interface CardProps {
  recipe: Recipe
  width: number
  height: number
  place: string
  /** Hoe ver de stapel is geveegd, waar deze kaart ligt, en hoe breed een stap is. */
  scroll: SharedValue<number>
  at: number
  step: number
  onPress: (recipe: Recipe) => void
  onGo: ((by: 1 | -1) => void) | null
}

const Card = memo(function Card({ recipe, width, height, place, scroll, at, step, onPress, onGo }: CardProps) {
  const { ref, part, from } = useOrigin(radius.card)
  const { photo, onBroken } = usePhoto(recipe)
  const room = height - FOOT
  const dish = Math.min(width + 2, room - 54)
  // Onder je vinger wijkt de kaart iets terug; het bord rolt erin en eruit
  const back = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(Math.abs(scroll.get() - at) / step, [0, 1], [1, 0.94], 'clamp') }] }))
  const roll = useAnimatedStyle(() => {
    const d = Math.max(-1, Math.min(1, (at - scroll.get()) / step))
    return { transform: [{ translateX: d * 46 }, { rotate: `${d * 38}deg` }] }
  })
  return (
    <Animated.View ref={ref} collapsable={false} style={[styles.card, { width, height, backgroundColor: groundOf(recipe) }, back]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${recipe.title}`} onPress={() => from(() => onPress(recipe))} style={StyleSheet.absoluteFill}>
        {photo ? (
          <View ref={part('foto')} collapsable={false}>
            <Photo recipe={recipe} photo={photo} onBroken={onBroken} style={{ width, height: room - 22 }} />
          </View>
        ) : (
          <>
            <View style={[styles.under, { left: (width - dish * 0.94) / 2, top: 34 + dish * 0.03, width: dish * 0.94, height: dish * 0.94 }]} />
            <Animated.View style={[{ position: 'absolute', left: (width - dish) / 2, top: 34 }, roll]}>
              <View ref={part('foto')} collapsable={false}>
                <Dish recipe={recipe} size={dish} />
              </View>
            </Animated.View>
          </>
        )}
        <View style={styles.text}>
          <Txt size={16} weight={550} color={color.receptenInkt} style={{ marginBottom: 9 }}>
            {kind(recipe)}
          </Txt>
          <View ref={part('titel', { size: titleSize(recipe.title, 42, width - 44) })} collapsable={false}>
            <Title size={titleSize(recipe.title, 42, width - 44)} numberOfLines={4}>
              {recipe.title}
            </Title>
          </View>
        </View>
        {!!recipe.time_minutes && (
          <Txt size={16} color={color.soft} style={styles.time}>
            {recipe.time_minutes} min
          </Txt>
        )}
      </Pressable>
      {onGo && (
        <View style={styles.steps} pointerEvents="box-none">
          <Txt size={15} color={color.soft} style={{ marginRight: 8 }}>
            {place}
          </Txt>
          <Round label="Vorig recept" icon="terug" size={22} box={48} fill={color.glass} onPress={() => onGo(-1)} />
          <Round label="Volgend recept" icon="door" size={22} box={48} fill={color.glass} onPress={() => onGo(1)} />
        </View>
      )}
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, overflow: 'hidden' },
  under: { position: 'absolute', borderRadius: 999, boxShadow: '0 26px 26px #3A2A1833' },
  text: { position: 'absolute', left: 24, right: 20, bottom: 26 + 48, height: FOOT - 26 - 48 - 6, justifyContent: 'flex-start' },
  time: { position: 'absolute', left: 24, bottom: 26 + 13 },
  steps: { position: 'absolute', right: 20, bottom: 26, flexDirection: 'row', alignItems: 'center', gap: 8 },
})
