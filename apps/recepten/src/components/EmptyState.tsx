import { Title, Txt } from '@mini/shared/ui/Text'
import { BAR, color, radius } from '@mini/shared/ui/theme'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export function EmptyState() {
  const { top, bottom } = useSafeAreaInsets()
  return (
    <View
      style={{
        position: 'absolute',
        top: top + 14,
        bottom: BAR + bottom,
        left: 14,
        right: 14,
        paddingVertical: 64,
        paddingHorizontal: 24,
        borderRadius: radius.card,
        backgroundColor: color.recepten,
      }}
    >
      <Title size={44} color={color.white}>
        Nog geen recepten
      </Title>
      <Txt size={18} color={color.white} style={{ marginTop: 16 }}>
        Geef Claude een link naar een recept en vraag om het in Thuis te bewaren. Dan verschijnt het hier.
      </Txt>
    </View>
  )
}
