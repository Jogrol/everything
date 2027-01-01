import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export function EmptyState() {
  const { top, bottom } = useSafeAreaInsets()
  return (
    <View style={[styles.card, { top: top + 14, bottom: aboveBar(bottom) }]}>
      <View style={styles.table} />
      <View style={styles.plate}>
        <View style={styles.well} />
      </View>
      <Title size={40} style={{ maxWidth: 260 }}>
        Nog geen recepten
      </Title>
      <Txt color={color.soft} style={{ marginTop: 12, lineHeight: 24 }}>
        Geef Claude een link naar een recept en vraag om het in Thuis te bewaren.
      </Txt>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: EDGE,
    right: EDGE,
    paddingTop: 28,
    paddingHorizontal: 22,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: color.white,
    boxShadow: shadow.card,
  },
  table: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '49%', backgroundColor: '#F4EBDF' },
  plate: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: '12%',
    width: '84%',
    maxWidth: 320,
    aspectRatio: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF4E2',
    boxShadow: '0 12px 0 0 #D5CABB',
  },
  well: { width: '71%', height: '71%', borderRadius: 999, borderWidth: 5, borderColor: '#EAD9BD', backgroundColor: color.white },
})
