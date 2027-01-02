import { toastUndo } from '@mini/shared/lib/toast'
import { useViewing } from '@mini/shared/lib/viewing'
import { ingredientQuantity, stepParts } from '@mini/shared/recipes/model'
import { useRecipes, type Recipe } from '@mini/shared/recipes/store'
import { BarRound } from '@mini/shared/ui/Bar'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { useOpening } from '@mini/shared/ui/motion'
import { Screen } from '@mini/shared/ui/Screen'
import { font, Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, radius } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Dish, Photo, usePhoto } from '../../components/DishImage'
import { EditSheet } from '../../components/EditSheet'
import { ListButton } from '../../components/ListButton'
import { ShopSheet } from '../../components/ShopSheet'
import { useAwake } from '../../components/useAwake'
import { openSite } from '../../discover/visit'
import { groundOf, titleSize } from '../../view'

const HEADER = 386
/** Lichte vlek achter een ingrediënt in de bereiding. */
const MARK = '#F6E9E4'

function sourceOf(recipe: Recipe) {
  const m = recipe.source_url?.match(/^https?:\/\/(?:www\.)?([^/?#:@]+)/i)
  return m ? { url: recipe.source_url!, host: m[1]! } : null
}

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const recipes = useRecipes()
  const recipe = recipes.byId(id)
  useViewing('recept', id)
  const insets = useSafeAreaInsets()
  const { width, height } = useFrame()
  const [shopping, setShopping] = useState(false)
  const [editing, setEditing] = useState(false)
  const { photo, onBroken } = usePhoto(recipe)
  const touched = useAwake()

  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')))

  function remove(gone: Recipe) {
    setEditing(false)
    close()
    const undo = recipes.removeWithUndo(gone)
    toastUndo(`${gone.title} is verwijderd`, undo)
  }

  const site = recipe && sourceOf(recipe)
  const bar = (
    <>
      <BarRound place="links" label="Sluit recept" icon="neer" onPress={close} />
      {site && !recipe?.ingredients.length ? (
        <Pill label={`Open ${site.host}`} icon="link" onPress={() => openSite(site.url)} />
      ) : (
        <Pill label="Zet op de lijst" icon="plus" disabled={!recipe} onPress={() => setShopping(true)} />
      )}
      <ListButton />
    </>
  )

  if (!recipe) {
    return (
        <Screen opening={opening} ground={color.receptenGrond} bar={bar}>
          {!recipes.loading && (
            <Title size={40} style={{ marginTop: insets.top + 60, marginHorizontal: 24 }}>
              {recipes.missing ? 'Dit recept laadt niet' : 'Dit recept is er niet meer'}
            </Title>
          )}
        </Screen>
    )
  }

  const dish = Math.min(380, width * 0.9)
  const ground = groundOf(recipe)

  return (
      <Screen opening={opening}
        ground={ground}
        fade={color.white}
        bar={bar}
        sheets={
          <>
            <ShopSheet open={shopping} onClose={() => setShopping(false)} recipe={recipe} />
            <EditSheet open={editing} onClose={() => setEditing(false)} recipe={recipe} onRemove={() => remove(recipe)} />
          </>
        }
      >
        <ScrollView showsVerticalScrollIndicator={false} overScrollMode="never" onTouchStart={touched}>
          <View style={[styles.header, { minHeight: HEADER + insets.top, paddingTop: insets.top + 14 }]}>
            <View style={styles.titleRow}>
              <Title size={titleSize(recipe.title, 38, width - 96)} style={{ flex: 1, marginTop: 6 }}>
                {recipe.title}
              </Title>
              <Round label="Bewerk recept" icon="pen" size={21} box={48} fill={color.glass} onPress={() => setEditing(true)} />
            </View>
            {photo ? (
              <Photo recipe={recipe} photo={photo} onBroken={onBroken} style={styles.photo} />
            ) : (
              <Dish recipe={recipe} size={dish} style={{ marginTop: 14, marginBottom: dish * -0.29, alignSelf: 'center' }} />
            )}
          </View>

          <View style={[styles.article, { minHeight: height - HEADER, paddingBottom: aboveBar(insets.bottom) + 26 }]}>
            <View style={styles.facts}>
              {!!recipe.time_minutes && <Fact icon="klok" text={`${recipe.time_minutes} min`} />}
              {recipe.ingredients.length > 0 && <Fact text={`${recipe.servings} ${recipe.servings === 1 ? 'persoon' : 'personen'}`} />}
              {site && (
                <Pressable accessibilityRole="link" hitSlop={12} onPress={() => openSite(site.url)}>
                  <Fact icon="link" text={site.host} underline />
                </Pressable>
              )}
            </View>

            {recipe.ingredients.length > 0 ? (
              <Title size={26} style={{ marginTop: 30, marginBottom: 6 }}>
                Nodig
              </Title>
            ) : (
              <Txt color={color.soft} style={{ marginTop: 26, lineHeight: 24 }}>
                Dit recept staat alleen op de site.
              </Txt>
            )}
            {recipe.ingredients.map((i, n) => (
              <View key={n} style={styles.ingredient}>
                <Txt weight={550} style={{ width: 78 }}>
                  {ingredientQuantity(i)}
                </Txt>
                <View style={{ flex: 1 }}>
                  <Txt>{i.name}</Txt>
                  {!!i.note && (
                    <Txt size={15} color={color.faint}>
                      {i.note}
                    </Txt>
                  )}
                </View>
              </View>
            ))}

            {recipe.steps.length > 0 && (
              <>
                <Title size={26} style={{ marginTop: 38, marginBottom: 14 }}>
                  Zo maak je het
                </Title>
                <View style={{ gap: 24 }}>
                  {recipe.steps.map((s, n) => (
                    <View key={n} style={{ flexDirection: 'row', gap: 10 }}>
                      <Text style={styles.number}>{n + 1}</Text>
                      <Txt size={18} style={{ flex: 1, lineHeight: 29 }}>
                        {stepParts(s).map((p, k) =>
                          p.ingredient ? (
                            <Text key={k} style={{ fontFamily: font(550), backgroundColor: MARK }}>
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
              <View style={styles.notes}>
                <Txt size={16} style={{ lineHeight: 24 }}>{recipe.notes}</Txt>
              </View>
            )}
          </View>
        </ScrollView>
      </Screen>
  )
}

function Fact({ icon, text, underline }: { icon?: IconName; text: string; underline?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {icon && <Icon name={icon} size={20} />}
      <Txt size={16} weight={550} style={underline && { textDecorationLine: 'underline' }}>
        {text}
      </Txt>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { overflow: 'hidden' },
  titleRow: { minHeight: 112, paddingLeft: 20, paddingRight: 16, flexDirection: 'row', alignItems: 'flex-start' },
  photo: { flexGrow: 1, minHeight: 290, marginTop: 14, marginHorizontal: 16, marginBottom: -40, borderRadius: radius.group },
  article: { paddingTop: 26, paddingHorizontal: 22, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: color.white },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 },
  ingredient: { flexDirection: 'row', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: color.line },
  number: { width: 30, fontFamily: font(500), fontSize: 24, lineHeight: 29, letterSpacing: -1.2, color: color.receptenInkt },
  notes: { marginTop: 28, paddingVertical: 20, paddingHorizontal: 22, borderRadius: radius.group, backgroundColor: color.field },
})
