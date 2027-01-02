import { artFor } from '@mini/shared/recipes/art'
import { dishes } from '@mini/shared/recipes/dishes'
import type { Recipe } from '@mini/shared/recipes/store'
import { Image } from 'expo-image'
import { useState } from 'react'
import type { ImageStyle, StyleProp } from 'react-native'

/** De foto van een recept, of null als die er niet is of niet laadt. Dan komt er een tekening. */
export function usePhoto(recipe: Pick<Recipe, 'image_url'> | null) {
  const [broken, setBroken] = useState<string | null>(null)
  const url = recipe?.image_url
  return { photo: url && url !== broken ? url : null, onBroken: () => setBroken(url ?? null) }
}

/** Foto die een vlak vult, met de hoeken van dat vlak. */
export function Photo({ recipe, photo, onBroken, style }: { recipe: Pick<Recipe, 'id'>; photo: string; onBroken: () => void; style: StyleProp<ImageStyle> }) {
  return (
    <Image source={photo} style={style} contentFit="cover" transition={150} recyclingKey={recipe.id} onError={onBroken} accessible={false} />
  )
}

/** Het getekende bord. */
export function Dish({ recipe, size, style }: { recipe: Pick<Recipe, 'id' | 'title' | 'tags'>; size: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={dishes[artFor(recipe).dish]} style={[{ width: size, height: size }, style]} recyclingKey={recipe.id} accessible={false} />
}
