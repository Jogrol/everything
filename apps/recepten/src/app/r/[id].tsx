import { toast } from '@mini/shared/lib/toast'
import { ingredientQuantity, stepParts } from '@mini/shared/recipes/model'
import { useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { Screen } from '@mini/shared/ui/Screen'
import { font, Title, TITLE, Txt } from '@mini/shared/ui/Text'
import { BAR, color, radius } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { DishImage } from '../../components/DishImage'
import { EditSheet } from '../../components/EditSheet'
import { ListButton } from '../../components/ListButton'
import { ShopSheet } from '../../components/ShopSheet'
import { lookOf, titleSize } from '../../view'

const HEADER = 430

function sourceOf(recipe: Recipe) {
  const m = recipe.source_url?.match(/^https?:\/\/(?:www\.)?([^/?#:@]+)/i)
  return m ? { url: recipe.source_url!, host: m[1]! } : null
}

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const recipes = useRecipes()
  const recipe = recipes.byId(id)
  const insets = useSafeAreaInsets()
  const { width, height } = useFrame()
  const [shopping, setShopping] = useState(false)
  const [editing, setEditing] = useState(false)

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))

  async function remove(gone: Recipe) {
    setEditing(false)
    close()
    const undo = await recipes.removeWithUndo(gone)
    toast(`${gone.title} verwijderd`, { label: 'Herstel', run: undo }, 6000)
  }

  const bar = (
    <>
      <Round label="Sluit recept" icon="neer" style={{ backgroundColor: '#EFECE8' }} onPress={close} />
      <Pill label="Zet op de lijst" icon="plus" disabled={!recipe} onPress={() => setShopping(true)} />
      <ListButton />
    </>
  )

  if (!recipe) {
    return (
      <Screen bar={bar}>
        {!recipes.loading && (
          <Title size={40} style={{ marginTop: insets.top + 60, marginHorizontal: 24 }}>
            Dit recept is er niet meer
          </Title>
        )}
      </Screen>
    )
  }

  const look = lookOf(recipe)
  const source = sourceOf(recipe)
  const dish = Math.min(380, width * 0.97)

  return (
    <Screen
      statusBar={look.ink === '#FFFFFF' ? 'light' : 'dark'}
      fade={color.white}
      bar={bar}
      sheets={
        <>
          <ShopSheet open={shopping} onClose={() => setShopping(false)} recipe={recipe} />
          <EditSheet open={editing} onClose={() => setEditing(false)} recipe={recipe} onRemove={() => remove(recipe)} />
        </>
      }
    >
      <ScrollView style={{ flex: 1, backgroundColor: look.card }} showsVerticalScrollIndicator={false} overScrollMode="never">
        <View style={[styles.header, { minHeight: HEADER + insets.top, paddingTop: insets.top + 26 }]}>
          <Txt size={15} weight={600} color={look.ink} style={{ marginRight: 44, textTransform: 'none' }}>
            {recipe.tags.join(', ').replace(/^./, (c) => c.toUpperCase()) || ' '}
          </Txt>
          <Title size={titleSize(recipe.title, 44, width - 48)} color={look.ink} style={{ marginTop: 16 }}>
            {recipe.title}
          </Title>
          <DishImage recipe={recipe} size={dish} style={{ marginTop: 24, marginBottom: -170, alignSelf: 'center' }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Bewerk" onPress={() => setEditing(true)} style={[styles.edit, { top: insets.top + 14 }]}>
            <Icon name="pen" color={look.ink} />
          </Pressable>
        </View>

        <View style={[styles.article, { minHeight: height - HEADER, paddingBottom: BAR + insets.bottom + 28 }]}>
          <View style={styles.facts}>
            {!!recipe.time_minutes && <Fact icon="klok" text={`${recipe.time_minutes} min`} />}
            <Fact icon="pers" text={`${recipe.servings} ${recipe.servings === 1 ? 'persoon' : 'personen'}`} />
            {source && (
              <Pressable accessibilityRole="link" hitSlop={12} onPress={() => Linking.openURL(source.url).catch(() => toast('De link kon niet worden geopend.'))}>
                <Fact icon="link" text={source.host} underline />
              </Pressable>
            )}
          </View>

          <Title size={27} style={{ marginTop: 26, marginBottom: 6 }}>
            Nodig
          </Title>
          {recipe.ingredients.map((i, n) => (
            <View key={n} style={styles.ingredient}>
              <Txt size={17} weight={600} num style={{ width: 84 }}>
                {ingredientQuantity(i)}
              </Txt>
              <View style={{ flex: 1 }}>
                <Txt size={17}>{i.name}</Txt>
                {!!i.note && (
                  <Txt size={15} color={color.soft}>
                    {i.note}
                  </Txt>
                )}
              </View>
            </View>
          ))}

          {recipe.steps.length > 0 && (
            <>
              <Title size={27} style={{ marginTop: 34, marginBottom: 14 }}>
                Zo maak je het
              </Title>
              <View style={{ gap: 20 }}>
                {recipe.steps.map((s, n) => (
                  <View key={n} style={{ flexDirection: 'row', gap: 10 }}>
                    <Text style={styles.number}>{n + 1}</Text>
                    <Txt size={18} style={{ flex: 1, lineHeight: 29 }}>
                      {stepParts(s).map((p, k) =>
                        p.ingredient ? (
                          <Text key={k} style={{ fontFamily: font(600), backgroundColor: look.tint }}>
                            {`\u00a0${p.text.length <= 20 ? p.text.replaceAll(' ', '\u00a0') : p.text}\u00a0`}
                          </Text>
                        ) : (
                          p.text
                        ),
                      )}
                    </Txt>
                  </View>
                ))}
              </View>
            </>
          )}

          {!!recipe.notes && (
            <View style={[styles.notes, { backgroundColor: look.tint }]}>
              <Txt style={{ lineHeight: 24 }}>{recipe.notes}</Txt>
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  )
}

function Fact({ icon, text, underline }: { icon: IconName; text: string; underline?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name={icon} size={19} />
      <Txt size={15} weight={500} num style={underline && { textDecorationLine: 'underline' }}>
        {text}
      </Txt>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { paddingLeft: 24, paddingRight: 20, overflow: 'hidden' },
  edit: { position: 'absolute', right: 14, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  article: { padding: 24, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, backgroundColor: color.white },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  ingredient: { flexDirection: 'row', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: color.line },
  number: { width: 34, fontFamily: TITLE, fontSize: 26, lineHeight: 30, color: color.ink },
  notes: { marginTop: 28, paddingVertical: 18, paddingHorizontal: 20, borderRadius: 22 },
})
