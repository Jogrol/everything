import { useStore } from '@mini/shared/lib/store'
import { useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { BAR, color, radius } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { DishImage } from '../components/DishImage'
import { EmptyState } from '../components/EmptyState'
import { ListButton } from '../components/ListButton'
import { ShopSheet } from '../components/ShopSheet'
import { frontId, kind, lookOf, titleSize } from '../view'

const EDGE = 20
const GAP = 10

/** De stapel: elk recept een kaart, vegen naar het volgende. */
export default function DeckScreen() {
  const { all, byId, loading } = useRecipes()
  const router = useRouter()
  const { width, height } = useFrame()
  const insets = useSafeAreaInsets()
  const [shopping, setShopping] = useState(false)
  const deck = useRef<FlatList<Recipe>>(null)

  const front = byId(useStore(frontId)) ?? all[0] ?? null
  const ground = front ? lookOf(front).tint : color.receptenGrond
  const background = useAnimatedStyle(() => ({ backgroundColor: withTiming(ground, { duration: 500 }) }))

  const card = { width: width - 2 * EDGE, height: height - insets.top - 14 - BAR - insets.bottom }
  const step = card.width + GAP
  const place = Math.max(0, all.findIndex((r) => r.id === front?.id))
  const latest = useRef(place)
  latest.current = place

  // Terug uit Alles of een recept: leg wat je het laatst bekeek vooraan
  useFocusEffect(useCallback(() => deck.current?.scrollToOffset({ offset: latest.current * step, animated: false }), [step]))

  return (
    <Screen
      bar={
        <>
          <Round label="Alle recepten" icon="raster" onPress={() => router.push('/alle')} />
          <Pill label="Zet op de lijst" icon="plus" disabled={!front} onPress={() => setShopping(true)} />
          <ListButton />
        </>
      }
      sheets={front && <ShopSheet open={shopping} onClose={() => setShopping(false)} recipe={front} />}
    >
      <Animated.View style={[{ flex: 1 }, background]}>
        <FlatList
          ref={deck}
          horizontal
          data={all}
          keyExtractor={(r) => r.id}
          style={{ marginTop: insets.top + 14, height: card.height, flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: EDGE, gap: GAP }}
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          disableIntervalMomentum
          initialNumToRender={2}
          windowSize={5}
          initialScrollIndex={place || undefined}
          getItemLayout={(_, index) => ({ length: step, offset: index * step, index })}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const at = all[Math.round(e.nativeEvent.contentOffset.x / step)]
            if (at) frontId.set(at.id)
          }}
          renderItem={({ item }) => <Card recipe={item} {...card} onPress={() => router.push(`/r/${item.id}`)} />}
        />
        {!all.length && !loading && <EmptyState />}
      </Animated.View>
    </Screen>
  )
}

function Card({ recipe, width, height, onPress }: { recipe: Recipe; width: number; height: number; onPress: () => void }) {
  const look = lookOf(recipe)
  // Net iets breder dan de kaart; op een laag scherm kleiner zodat de titel past
  const dish = Math.min(width * 1.37, height * 0.65)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={recipe.title} onPress={onPress} style={[styles.card, { width, height, backgroundColor: look.card }]}>
      <DishImage recipe={recipe} size={dish} style={{ position: 'absolute', left: (width - dish) / 2, bottom: dish * -0.07 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt size={15} weight={600} color={look.ink}>
          {kind(recipe)}
        </Txt>
        {!!recipe.time_minutes && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="klok" size={18} color={look.ink} />
            <Txt size={15} weight={600} color={look.ink} num>
              {recipe.time_minutes} min
            </Txt>
          </View>
        )}
      </View>
      <Title size={titleSize(recipe.title, 50, width - 44)} color={look.ink} style={{ marginTop: 18 }}>
        {recipe.title}
      </Title>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { padding: 24, paddingRight: 20, borderRadius: radius.card, overflow: 'hidden' },
})
