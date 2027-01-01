import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { color } from '@mini/shared/ui/theme'
import { Image } from 'expo-image'
import { useState } from 'react'
import { View } from 'react-native'

/** Productfoto van Jumbo, of een rustig vlak als die er niet is. */
export function ProductImage({ uri, size = 54, icon = 'kar', fill = color.boodschappenPale }: { uri?: string | null; size?: number; icon?: IconName | null; fill?: string }) {
  const [broken, setBroken] = useState(false)
  const photo = uri && !broken
  return (
    <View style={{ width: size, height: size, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: photo ? 'transparent' : fill }}>
      {photo ? <Image source={uri} onError={() => setBroken(true)} style={{ width: size, height: size }} contentFit="contain" transition={150} /> : icon && <Icon name={icon} size={24} color={color.boodschappenKop} />}
    </View>
  )
}
