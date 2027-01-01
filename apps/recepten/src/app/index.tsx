import { useStore } from '@mini/shared/lib/store'
import { useViewing } from '@mini/shared/lib/viewing'
import { useRecipeNotices, useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Dish, Photo, usePhoto } from '../components/DishImage'
import { EmptyState } from '../components/EmptyState'
import { ListButton } from '../components/ListButton'
import { ShopSheet } from '../components/ShopSheet'
import { frontId, groundOf, kind, titleSize } from '../view'

/** Tekst en knoppen onderin de kaart, met de marge eronder. */
const FOOT = 262

/** De stapel: elk recept een kaart. Vegen of met de pijlen naar het volgende. */
export default function DeckScreen() {
  const { all, byId, loading } = useRecipes()
  const router = useRouter()
  const { width, height } = useFrame()
  const insets = useSafeAreaInsets()
  const [shopping, setShopping] = useState(false)
  const deck = useRef<FlatList<Recipe>>(null)
  useRecipeNotices((added) => frontId.set(added.id))

  const front = byId(useStore(frontId)) ?? all[0] ?? null
  useViewing('kaart', front?.id)
  const card = { width: width - 2 * EDGE, height: height - insets.top - 14 - aboveBar(insets.bottom) }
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

  return (
    <Screen
      ground={color.receptenGrond}
      toastLift={all.length ? FOOT - 6 : 0}
      bar={
        <>
          <Round label="Alle recepten" icon="raster" onPress={() => router.push('/alle')} />
          <Pill label="Zet op de lijst" icon="plus" disabled={!front} onPress={() => setShopping(true)} />
          <ListButton />
        </>
      }
      sheets={front && <ShopSheet open={shopping} onClose={() => setShopping(false)} recipe={front} />}
    >
      <FlatList
        ref={deck}
        horizontal
        pagingEnabled
        data={all}
        keyExtractor={(r) => r.id}
        style={{ marginTop: insets.top + 14, height: card.height, flexGrow: 0 }}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={2}
        windowSize={5}
        initialScrollIndex={place || undefined}
        getItemLayout={(_, index) => ({ length: width, offset: index * width, index })}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const at = all[Math.round(e.nativeEvent.contentOffset.x / width)]
          if (at) frontId.set(at.id)
        }}
        renderItem={({ item, index }) => (
          <View style={{ width, alignItems: 'center' }}>
            <Card recipe={item} {...card} place={`${index + 1} van ${all.length}`} onPress={() => router.push(`/r/${item.id}`)} onGo={all.length > 1 ? go : null} />
          </View>
        )}
      />
      {!all.length && !loading && <EmptyState />}
    </Screen>
  )
}

interface CardProps {
  recipe: Recipe
  width: number
  height: number
  place: string
  onPress: () => void
  onGo: ((by: 1 | -1) => void) | null
}

function Card({ recipe, width, height, place, onPress, onGo }: CardProps) {
  const { photo, onBroken } = usePhoto(recipe)
  const room = height - FOOT
  const dish = Math.min(width + 2, room - 54)
  return (
    <View style={[styles.card, { width, height, backgroundColor: groundOf(recipe) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${recipe.title}`} onPress={onPress} style={StyleSheet.absoluteFill}>
        {photo ? (
          <Photo recipe={recipe} photo={photo} onBroken={onBroken} style={{ width, height: room - 22 }} />
        ) : (
          <>
            <View style={[styles.under, { left: (width - dish * 0.94) / 2, top: 34 + dish * 0.03, width: dish * 0.94, height: dish * 0.94 }]} />
            <Dish recipe={recipe} size={dish} style={{ position: 'absolute', left: (width - dish) / 2, top: 34 }} />
          </>
        )}
        <View style={styles.text}>
          <Txt size={16} weight={550} color={color.receptenInkt} style={{ marginBottom: 9 }}>
            {kind(recipe)}
          </Txt>
          <Title size={titleSize(recipe.title, 42, width - 44)} numberOfLines={4}>
            {recipe.title}
          </Title>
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
          <Arrow label="Vorig recept" icon="terug" onPress={() => onGo(-1)} />
          <Arrow label="Volgend recept" icon="door" onPress={() => onGo(1)} />
        </View>
      )}
    </View>
  )
}

function Arrow({ label, icon, onPress }: { label: string; icon: 'terug' | 'door'; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.arrow, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={22} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 36, overflow: 'hidden' },
  under: { position: 'absolute', borderRadius: 999, boxShadow: '0 26px 26px #3A2A1833' },
  text: { position: 'absolute', left: 24, right: 20, bottom: 26 + 48, height: FOOT - 26 - 48 - 6, justifyContent: 'flex-start' },
  time: { position: 'absolute', left: 24, bottom: 26 + 13 },
  steps: { position: 'absolute', right: 20, bottom: 26, flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFB8' },
})
