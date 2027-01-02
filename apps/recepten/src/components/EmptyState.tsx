import { NotLoaded } from '@mini/shared/ui/NotLoaded'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Met `retry` is het laden mislukt, en weten we dus niet of er recepten zijn. */
export function EmptyState({ retry, top: above = 14 }: { retry?: () => Promise<void>; top?: number }) {
  const { top, bottom } = useSafeAreaInsets()
  if (retry)
    return (
      <View style={{ position: 'absolute', left: EDGE, right: EDGE, top: top + above }}>
        <NotLoaded title="Je recepten laden niet" retry={retry} />
      </View>
    )
  return (
    <View style={[styles.card, { top: top + above, bottom: aboveBar(bottom) }]}>
      <View style={styles.table} />
      <View style={styles.plate}>
        <View style={styles.well} />
      </View>
      <Title size={40} style={{ maxWidth: 260 }}>
        Nog geen recepten
      </Title>
      <Txt color={color.soft} style={{ marginTop: 12, lineHeight: 24 }}>
        Kijk bij Ontdek wat je lekker lijkt, of geef Claude een link naar een recept.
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
