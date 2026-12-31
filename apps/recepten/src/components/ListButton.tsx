import { openApp } from '@mini/shared/lib/apps'
import { useShopping } from '@mini/shared/shopping/store'
import { Round } from '@mini/shared/ui/Buttons'
import { color } from '@mini/shared/ui/theme'
import type { StyleProp, ViewStyle } from 'react-native'

/** Naar de andere app. */
export function ListButton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { length } = useShopping().open
  return <Round label={`Open Boodschappen, ${length} te halen`} icon="lijst" ink={color.boodschappenInkt} style={style} onPress={() => openApp('boodschappen')} />
}
