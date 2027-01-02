import { Round } from '@mini/shared/ui/Buttons'
import { Tap } from '@mini/shared/ui/motion'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, radius } from '@mini/shared/ui/theme'
import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import { SITES } from '../discover/sites'
import type { Find } from '../discover/store'
import { groundOf } from '../view'
import { Dish, Photo, usePhoto } from './DishImage'

const GLASS = '#FFFFFFE6'
export const siteName = (find: Find) => SITES.find((s) => s.id === find.site)?.name ?? ''

interface Props {
  find: Find
  width: number
  /** De eerste van vandaag, zo breed als het scherm. */
  big?: boolean
  kept: boolean
  onOpen: (find: Find) => void
  onKeep: (find: Find) => void
  onMore: (find: Find) => void
}

/** Een vondst: foto, titel en van welke site. Een tik opent de site, de plus bewaart hem meteen. */
export const FindCard = memo(function FindCard({ find, width, big, kept, onOpen, onKeep, onMore }: Props) {
  const { photo, onBroken } = usePhoto(find)
  const height = Math.round(width * (big ? 1 : 1.12))
  const about = [siteName(find), find.time_minutes && `${find.time_minutes} min`].filter(Boolean).join(' · ')
  const fill = { width, height }
  return (
    <View style={{ width }}>
      <Tap accessibilityRole="link" accessibilityLabel={`${find.title}, ${about}`} accessibilityHint="Opent de site" onPress={() => onOpen(find)} onLongPress={() => onMore(find)}>
        <View style={[styles.photo, fill, { borderRadius: big ? radius.card : radius.group, backgroundColor: groundOf(find) }]}>
          {photo ? <Photo recipe={find} photo={photo} onBroken={onBroken} style={fill} /> : <Dish recipe={find} size={width * 0.78} />}
        </View>
        {big ? (
          <Title size={28} numberOfLines={3} style={{ marginTop: 14, marginHorizontal: 4 }}>
            {find.title}
          </Title>
        ) : (
          <Txt weight={550} numberOfLines={3} style={styles.title}>
            {find.title}
          </Txt>
        )}
      </Tap>
      <View style={styles.foot}>
        <Txt size={big ? 16 : 14} color={color.soft} numberOfLines={2} style={{ flex: 1 }}>
          {big ? about : about.replace(' · ', '\n')}
        </Txt>
        <Round label={`Meer over ${find.title}`} icon="meer" size={20} box={48} ink={color.soft} onPress={() => onMore(find)} style={styles.more} />
      </View>
      <Round
        label={kept ? `${find.title} staat bij je recepten, haal eruit` : `Zet ${find.title} bij mijn recepten`}
        icon={kept ? 'vink' : 'plus'}
        size={22}
        box={48}
        ink={kept ? color.white : color.ink}
        fill={kept ? color.recepten : GLASS}
        onPress={() => onKeep(find)}
        style={styles.keep}
      />
    </View>
  )
})

const styles = StyleSheet.create({
  photo: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 10, marginHorizontal: 4, lineHeight: 20, letterSpacing: -0.42 },
  foot: { marginLeft: 4, flexDirection: 'row', alignItems: 'flex-start', paddingTop: 4 },
  more: { marginTop: -14, marginBottom: -12 },
  keep: { position: 'absolute', right: 8, top: 8 },
})
