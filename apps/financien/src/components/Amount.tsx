import { euros, money } from '@mini/shared/costs/model'
import { Title } from '@mini/shared/ui/Text'
import { View } from 'react-native'

/** Groot bedrag met een klein euroteken, hoog ervoor. */
export function Amount({ cents, size, ink, room }: { cents: number; size: number; ink?: string; room: number }) {
  const text = euros(cents)
  const fit = Math.min(size, room / (0.45 + text.length * 0.58))
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={money(cents)} style={{ flexDirection: 'row' }}>
      <Title size={fit * 0.56} color={ink} style={{ letterSpacing: 0, marginRight: fit * 0.055, marginTop: fit * 0.03 }}>
        €
      </Title>
      <Title size={fit} color={ink}>
        {text}
      </Title>
    </View>
  )
}
