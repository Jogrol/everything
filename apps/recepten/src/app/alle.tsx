import { signOut } from '@mini/shared/lib/session'
import { isDemo } from '@mini/shared/lib/supabase'
import { useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { Quiet, Round } from '@mini/shared/ui/Buttons'
import type { FieldRef } from '@mini/shared/ui/Field'
import { Icon } from '@mini/shared/ui/Icon'
import { Screen } from '@mini/shared/ui/Screen'
import { font, Title, Txt } from '@mini/shared/ui/Text'
import { BAR, color } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { DishImage } from '../components/DishImage'
import { EmptyState } from '../components/EmptyState'
import { ListButton } from '../components/ListButton'
import { frontId, lookOf } from '../view'

export default function AllScreen() {
  const recipes = useRecipes()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const { zoek } = useLocalSearchParams<{ zoek?: string }>()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const field = useRef<FieldRef>(null)
  const shown = recipes.search(query, tag)

  // Vanaf het snelmenu op het beginscherm
  useEffect(() => {
    if (!zoek) return
    router.setParams({ zoek: undefined })
    setTimeout(() => field.current?.focus(), 300)
  }, [zoek, router])

  // De zoekbalk schuift mee omhoog, zodat je ziet wat je typt
  const { height: keyboard } = useReanimatedKeyboardAnimation()
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(0, keyboard.get() + insets.bottom) }] }))

  const open = (r: Recipe) => {
    frontId.set(r.id)
    router.push(`/r/${r.id}`)
  }
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))

  return (
    <Screen
      fade={color.receptenGrond}
      bar={
        <Animated.View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }, lift]}>
          <Round label="Terug naar de kaarten" icon="kaart" onPress={close} />
          <View style={styles.search}>
            <Icon name="zoek" size={22} stroke={2.3} color={color.white} />
            <TextInput
              ref={field}
              value={query}
              onChangeText={setQuery}
              placeholder="Zoek recept"
              placeholderTextColor="#CFCAC2"
              selectionColor={color.boodschappen}
              cursorColor={color.white}
              accessibilityLabel="Zoek op recept of ingrediënt"
              returnKeyType="search"
              autoComplete="off"
              autoCorrect={false}
              style={styles.input}
            />
            {!!query && (
              <Pressable accessibilityRole="button" accessibilityLabel="Wis zoekopdracht" hitSlop={14} onPress={() => setQuery('')}>
                <Icon name="kruis" size={20} stroke={2.4} color={color.white} />
              </Pressable>
            )}
          </View>
          <ListButton />
        </Animated.View>
      }
    >
      <FlatList
        data={shown}
        keyExtractor={(r) => r.id}
        numColumns={2}
        style={{ flex: 1, backgroundColor: color.receptenGrond }}
        contentContainerStyle={{ paddingTop: insets.top + 26, paddingHorizontal: 16, paddingBottom: BAR + insets.bottom + 18, gap: 10 }}
        columnWrapperStyle={{ gap: 10 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <Title size={40} style={{ marginHorizontal: 4 }}>
              Recepten
            </Title>
            {recipes.tags.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={{ marginHorizontal: -16, marginTop: 18, marginBottom: 6 }}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
              >
                {[null, ...recipes.tags].map((t) => (
                  <Pressable
                    key={t ?? ''}
                    accessibilityRole="button"
                    accessibilityState={{ selected: tag === t }}
                    onPress={() => setTag(t === tag ? null : t)}
                    style={[styles.tag, tag === t && { backgroundColor: color.ink }]}
                  >
                    <Txt size={15} weight={600} color={tag === t ? color.white : color.ink}>
                      {t ?? 'Alles'}
                    </Txt>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </>
        }
        renderItem={({ item }) => <Tile recipe={item} width={(width - 42) / 2} onPress={() => open(item)} />}
        ListFooterComponent={
          <>
            {recipes.all.length > 0 && !shown.length && <Txt style={{ marginVertical: 40, textAlign: 'center' }}>Geen recept gevonden.</Txt>}
            {!isDemo && <Quiet label="Uitloggen" onPress={signOut} style={{ alignSelf: 'center', marginTop: 18 }} />}
          </>
        }
      />
      {!recipes.all.length && !recipes.loading && <EmptyState />}
    </Screen>
  )
}

function Tile({ recipe, width, onPress }: { recipe: Recipe; width: number; onPress: () => void }) {
  const look = lookOf(recipe)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={recipe.title} onPress={onPress} style={[styles.tile, { width, backgroundColor: look.card }]}>
      <DishImage recipe={recipe} size={176} style={{ position: 'absolute', left: (width - 176) / 2, top: 106 }} />
      <Title size={19} color={look.ink} numberOfLines={3}>
        {recipe.title}
      </Title>
      {!!recipe.time_minutes && (
        <Txt size={14} weight={600} color={look.ink} num style={{ position: 'absolute', left: 14, top: 80 }}>
          {recipe.time_minutes} min
        </Txt>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  search: {
    flex: 1,
    height: 60,
    paddingHorizontal: 16,
    borderRadius: 30,
    backgroundColor: color.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  input: { flex: 1, minWidth: 0, height: 60, padding: 0, color: color.white, fontFamily: font(), fontSize: 17 },
  tag: { height: 44, paddingHorizontal: 17, borderRadius: 22, backgroundColor: color.white, justifyContent: 'center' },
  tile: { height: 232, padding: 14, paddingRight: 10, borderRadius: 26, overflow: 'hidden' },
})
