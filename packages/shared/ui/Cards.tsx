import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from './Icon'
import { Appear, Turn } from './motion'
import { Title, Txt } from './Text'
import { radius } from './theme'
import { useTone } from './tone'

/** Kop boven een kaart, met eventueel een aantal en rechts een rustige knop. Met `onToggle` klapt hij open en dicht. */
export function SectionHead({ title, count, ink, open, onToggle, children }: { title: string; count?: number; ink?: string; open?: boolean; onToggle?: () => void; children?: ReactNode }) {
  const { soft } = useTone()
  const text = (
    <Txt size={15} weight={550} color={ink ?? soft} accessibilityRole="header">
      {title}
      {count !== undefined && (
        <Txt size={15} color={soft}>
          {'  '}
          {count}
        </Txt>
      )}
    </Txt>
  )
  return (
    <View style={[styles.head, onToggle && { minHeight: 48, marginBottom: 2 }]}>
      {onToggle ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!open }} onPress={onToggle} style={styles.fold}>
          {text}
          <Turn open={!!open}>
            <Icon name="neer" size={18} color={soft} />
          </Turn>
        </Pressable>
      ) : (
        text
      )}
      {children}
    </View>
  )
}

/** Wat je ziet als er nog niets is, of als alles klaar is. De knoppen of voorstellen staan eronder. */
export function EmptyCard({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  const tone = useTone()
  return (
    <Appear style={[styles.empty, { backgroundColor: tone.card, boxShadow: tone.cardShadow }]}>
      <Title size={40}>{title}</Title>
      {!!text && (
        <Txt color={tone.soft} style={{ marginTop: 12, lineHeight: 24 }}>
          {text}
        </Txt>
      )}
      {children && <View style={{ marginTop: 22 }}>{children}</View>}
    </Appear>
  )
}

const styles = StyleSheet.create({
  head: { minHeight: 30, marginHorizontal: 6, marginBottom: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fold: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { paddingTop: 26, paddingHorizontal: 22, paddingBottom: 24, borderRadius: radius.card },
})
