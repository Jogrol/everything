import { haptic } from '@mini/shared/lib/platform'
import { setCategoryOrder, useSession } from '@mini/shared/lib/session'
import { toast } from '@mini/shared/lib/toast'
import { categories, orderedCategories } from '@mini/shared/shopping/categories'
import { Icon } from '@mini/shared/ui/Icon'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

const ROW = 62

/** De looproute door de winkel: sleep de afdelingen in de goede volgorde. */
export function OrderSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { household } = useSession()
  const [ids, setIds] = useState<string[]>([])
  const latest = useRef(ids)

  function show(next: string[]) {
    latest.current = next
    setIds(next)
  }
  useEffect(() => {
    if (open) show(orderedCategories(household?.category_order).map((c) => c.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function move(id: string, to: number) {
    const from = latest.current.indexOf(id)
    if (to < 0 || to >= latest.current.length || to === from) return
    const next = latest.current.filter((x) => x !== id)
    next.splice(to, 0, id)
    show(next)
    haptic()
  }
  const save = () => setCategoryOrder(latest.current).catch(() => toast('De volgorde is niet opgeslagen.'))

  return (
    <Sheet open={open} onClose={onClose} title="Jouw looproute">
      <View style={{ height: ROW * categories.length }}>
        {/* Vaste volgorde in de boom, alleen de plek verandert: anders breekt het slepen af */}
        {categories.map((c) => (
          <Row key={c.id} title={c.title} index={ids.indexOf(c.id)} onMove={(to) => move(c.id, to)} onDrop={save} />
        ))}
      </View>
    </Sheet>
  )
}

function Row({ title, index, onMove, onDrop }: { title: string; index: number; onMove: (to: number) => void; onDrop: () => void }) {
  const top = useSharedValue(index * ROW)
  const [dragging, setDragging] = useState(false)
  const start = useRef(0)
  const count = categories.length

  useEffect(() => {
    if (!dragging) top.set(withTiming(index * ROW, { duration: 200 }))
  }, [index, dragging, top])

  const drag = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onStart(() => {
      start.current = index * ROW
      setDragging(true)
    })
    .onUpdate((e) => {
      const y = Math.max(0, Math.min((count - 1) * ROW, start.current + e.translationY))
      top.set(y)
      onMove(Math.round(y / ROW))
    })
    .onFinalize(() => {
      if (!dragging) return
      setDragging(false)
      onDrop()
    })

  const place = useAnimatedStyle(() => ({ transform: [{ translateY: top.get() }] }))

  return (
    <Animated.View style={[styles.row, dragging && styles.dragging, place]}>
      <Txt color={color.faint} style={{ width: 24 }}>
        {index + 1}
      </Txt>
      <Txt weight={550} style={{ flex: 1 }}>
        {title}
      </Txt>
      <GestureDetector gesture={drag}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Verplaats ${title}`}
          accessibilityActions={[
            { name: 'decrement', label: 'Omhoog' },
            { name: 'increment', label: 'Omlaag' },
          ]}
          onAccessibilityAction={(e) => {
            onMove(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
            onDrop()
          }}
          style={styles.grip}
        >
          <Icon name="greep" />
        </View>
      </GestureDetector>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ROW - 8,
    paddingLeft: 16,
    paddingRight: 6,
    borderRadius: radius.field,
    backgroundColor: color.white,
    boxShadow: shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dragging: { zIndex: 1, boxShadow: shadow.toast },
  grip: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
})
