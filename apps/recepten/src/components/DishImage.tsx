import { artFor } from '@mini/shared/recipes/art'
import { dishes } from '@mini/shared/recipes/dishes'
import type { Recipe } from '@mini/shared/recipes/store'
import { Image } from 'expo-image'
import { useState } from 'react'
import type { ImageStyle, StyleProp } from 'react-native'

/** De foto van het recept, rond uitgesneden als een bord. Zonder (werkende) foto een tekening. */
export function DishImage({ recipe, size, style }: { recipe: Recipe; size: number; style?: StyleProp<ImageStyle> }) {
  const [broken, setBroken] = useState<string | null>(null)
  const photo = recipe.image_url && recipe.image_url !== broken ? recipe.image_url : null
  const box = { width: size, height: size }
  return photo ? (
    <Image
      source={photo}
      style={[box, { borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,0.35)' }, style]}
      contentFit="cover"
      transition={150}
      recyclingKey={recipe.id}
      onError={() => setBroken(photo)}
      accessible={false}
    />
  ) : (
    <Image source={dishes[artFor(recipe).dish]} style={[box, style]} recyclingKey={recipe.id} accessible={false} />
  )
}
