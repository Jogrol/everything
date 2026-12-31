import { deadline } from '@mini/shared/todos/dates'
import type { Todo } from '@mini/shared/todos/model'
import { Pill } from '@mini/shared/ui/Buttons'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, ease, radius } from '@mini/shared/ui/theme'
import { StyleSheet, View } from 'react-native'
import Animated, { Keyframe } from 'react-native-reanimated'

const deal = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 26 }, { rotate: '-3deg' }, { scale: 0.94 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }, { scale: 1 }], easing: ease },
}).duration(340)

interface Props {
  open: boolean
  onClose: () => void
  todo: Todo | null
  steps: Todo[]
  today: string
  /** Telt elke worp, zodat de kaart ook bij dezelfde taak opnieuw valt. */
  roll: number
  onAgain?: () => void
  onDo: (t: Todo) => void
}

/** Een willekeurige taak uit Later. */
export function SurpriseSheet({ open, onClose, todo, steps, today, roll, onAgain, onDo }: Props) {
  const about = [todo?.due_date && deadline(todo.due_date, today).label, steps.length && `${steps.filter((s) => s.done).length} van ${steps.length} stappen gedaan`].filter(Boolean).join(', ')
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Zin in deze?"
      footer={
        <>
          {onAgain && <Pill pale label="Andere" icon="dobbel" onPress={onAgain} />}
          <Pill label="Doen we" icon="vink" onPress={() => todo && onDo(todo)} />
        </>
      }
    >
      <View style={{ paddingBottom: 16 }}>
        <View style={[styles.under, { left: 28, right: 28, bottom: 0, backgroundColor: '#DDE4EE' }]} />
        <View style={[styles.under, { left: 14, right: 14, bottom: 8, backgroundColor: '#B9C6DA' }]} />
        <Animated.View key={roll} entering={deal} style={styles.card}>
          <Txt size={15} color="#D5DEEC">
            {about || 'Uit Later'}
          </Txt>
          <Title size={40} color={color.white}>
            {todo?.title}
          </Title>
        </Animated.View>
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  under: { position: 'absolute', height: 60, borderRadius: 30 },
  card: { minHeight: 212, padding: 24, borderRadius: radius.card, backgroundColor: color.taken, justifyContent: 'space-between', gap: 24 },
})
