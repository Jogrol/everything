import { useStable } from '@mini/shared/lib/stable'
import { isDemo } from '@mini/shared/lib/supabase'
import { useViewing } from '@mini/shared/lib/viewing'
import { searchRecipes, useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { BarRound } from '@mini/shared/ui/Bar'
import { Chip, Quiet } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { useClaudeSheet } from '@mini/shared/ui/ClaudeOption'
import type { FieldRef } from '@mini/shared/ui/Field'
import { Icon } from '@mini/shared/ui/Icon'
import { Appear, Tap } from '@mini/shared/ui/motion'
import { useOrigin } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { askSignOut } from '@mini/shared/ui/SignOut'
import { font, Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, BAR_HEIGHT, barBottom, color, EDGE, radius } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Dish, Photo, usePhoto } from '../components/DishImage'
import { EmptyState } from '../components/EmptyState'
import { ListButton } from '../components/ListButton'
import { frontId, groundOf } from '../view'

export default function AllScreen() {
  const recipes = useRecipes()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const { zoek, q, soort } = useLocalSearchParams<{ zoek?: string; q?: string; soort?: string }>()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const field = useRef<FieldRef>(null)
  const shown = useMemo(() => searchRecipes(recipes.all, query, tag), [recipes.all, query, tag])
  const { claudeButton, claudeSheet } = useClaudeSheet()
  useViewing('alle recepten')

  // Vanaf het snelmenu op het beginscherm
  useEffect(() => {
    if (!zoek) return
    router.setParams({ zoek: undefined })
    setTimeout(() => field.current?.focus(), 300)
  }, [zoek, router])

  // Claude zocht voor je
  useEffect(() => {
    if (q === undefined) return
    setQuery(q)
    setTag(soort || null)
    router.setParams({ q: undefined, soort: undefined })
  }, [q, soort, router])

  // De zoekbalk schuift mee omhoog, zodat je ziet wat je typt
  const { height: keyboard } = useReanimatedKeyboardAnimation()
  // Vooraf uitrekenen: een gewone functie aanroepen in een animatie laat de app op Android vastlopen
  const under = barBottom(insets.bottom) - 10
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(0, keyboard.get() + under) }] }))

  const open = useStable((r: Recipe) => {
    frontId.set(r.id)
    router.push(`/r/${r.id}`)
  })
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))

  return (
    <Screen
      ground={color.receptenGrond}
      fade={color.receptenGrond}
      sheets={claudeSheet}
      bar={
        <Animated.View style={[styles.bar, lift]}>
          <BarRound place="links" label="Terug naar de kaarten" icon="kaart" onPress={close} />
          <View style={styles.search}>
            <Icon name="zoek" size={21} stroke={2} color={color.white} />
            <TextInput
              ref={field}
              value={query}
              onChangeText={setQuery}
              placeholder="Zoek recept"
              placeholderTextColor={color.glass}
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
                <Icon name="kruis" size={20} stroke={2} color={color.white} />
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
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: EDGE, paddingBottom: aboveBar(insets.bottom) + 20, gap: 10 }}
        columnWrapperStyle={{ gap: 10 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <Title size={38} style={{ marginHorizontal: 4 }}>
              Recepten
            </Title>
            {recipes.tags.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={{ marginHorizontal: -EDGE, marginTop: 16, marginBottom: 12 }}
                contentContainerStyle={{ paddingHorizontal: EDGE, gap: 9 }}
              >
                {[null, ...recipes.tags].map((t) => (
                  <Chip key={t ?? ''} label={t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Alles'} on={tag === t} fill={color.recepten} rest={color.field} onPress={() => setTag(t === tag ? null : t)} />
                ))}
              </ScrollView>
            )}
          </>
        }
        renderItem={({ item, index }) => (
          <Appear key={tag ?? ''} n={index}>
            <Tile recipe={item} width={(width - 42) / 2} onPress={open} />
          </Appear>
        )}
        ListFooterComponent={
          <>
            {recipes.all.length > 0 && !shown.length && (
              <EmptyCard title="Niets gevonden" text={query.trim() ? `Je hebt geen recept met “${query.trim()}”. Geef Claude een link naar een recept, dan staat het hier.` : undefined} />
            )}
            <View style={{ marginTop: 14 }}>{claudeButton}</View>
            {!isDemo && <Quiet label="Uitloggen" ink={color.faint} onPress={() => askSignOut()} style={{ alignSelf: 'center' }} />}
          </>
        }
      />
      {!recipes.all.length && !recipes.loading && <EmptyState retry={recipes.missing ? recipes.refresh : undefined} />}
    </Screen>
  )
}

const Tile = memo(function Tile({ recipe, width, onPress }: { recipe: Recipe; width: number; onPress: (recipe: Recipe) => void }) {
  const { photo, onBroken } = usePhoto(recipe)
  const { ref, part, from } = useOrigin(radius.group)
  return (
    <Tap
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={recipe.title}
      onPress={() => from(() => onPress(recipe))}
      style={[styles.tile, { width, backgroundColor: groundOf(recipe) }]}
    >
      {photo ? (
        <View ref={part('foto')} collapsable={false} style={{ position: 'absolute', left: 0, right: 0, top: 112, bottom: 0 }}>
          <Photo recipe={recipe} photo={photo} onBroken={onBroken} style={StyleSheet.absoluteFill} />
        </View>
      ) : (
        <View ref={part('foto')} collapsable={false} style={{ position: 'absolute', left: (width - 176) / 2, top: 104 }}>
          <Dish recipe={recipe} size={176} />
        </View>
      )}
      <View ref={part('titel', { size: 17 })} collapsable={false}>
        <Txt weight={550} numberOfLines={3} style={{ lineHeight: 20, letterSpacing: -0.42 }}>
          {recipe.title}
        </Txt>
      </View>
      {!!recipe.time_minutes && (
        <Txt size={14} color={color.soft} style={{ position: 'absolute', left: 14, top: 80 }}>
          {recipe.time_minutes} min
        </Txt>
      )}
    </Tap>
  )
})

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    padding: 7,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: color.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  search: {
    flex: 1,
    height: 60,
    paddingHorizontal: 18,
    borderRadius: radius.button,
    backgroundColor: color.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  input: { flex: 1, minWidth: 0, height: 60, padding: 0, color: color.white, fontFamily: font(550), fontSize: 17 },
  tile: { height: 236, paddingTop: 16, paddingLeft: 14, paddingRight: 10, borderRadius: radius.group, overflow: 'hidden' },
})
