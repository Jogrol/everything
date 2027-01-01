import { haptic } from '@mini/shared/lib/platform'
import { dropPlace, type DropList, type ListId, type Todo } from '@mini/shared/todos/model'
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from 'react-native'
import { Gesture } from 'react-native-gesture-handler'
import { useSharedValue } from 'react-native-reanimated'

const HOLD = 320
/** Zo dicht bij een rand schuift de lijst vanzelf mee. */
const EDGE_ZONE = 110
const NUDGE = 12

export interface Dragging {
  todo: Todo
  list: ListId
  beforeId: string | null
}

/**
 * Vasthouden en slepen over beide lijsten. Alle plekken zijn gemeten in de inhoud van de scrollende lijst,
 * zodat ze blijven kloppen terwijl die meeschuift.
 */
export function useDrag({ scroll, screen, shown, onDrop }: { scroll: RefObject<ScrollViewInstance | null>; screen: number; shown: Record<ListId, Todo[]>; onDrop: (d: Dragging) => void }) {
  const [dragging, setDragging] = useState<Dragging | null>(null)
  const y = useSharedValue(0)
  const live = useRef<{ dragging: Dragging | null; from: number; y: number; offset: number; max: number; frame: number; ended: number }>({ dragging: null, from: 0, y: 0, offset: 0, max: 0, frame: 0, ended: 0 })
  const sections = useRef<Partial<Record<ListId, { top: number; height: number; inner: number }>>>({})
  const rows = useRef(new Map<string, number>())
  const latest = useRef(shown)
  latest.current = shown

  const section = (list: ListId) => (sections.current[list] ??= { top: 0, height: 0, inner: 0 })

  function places(): DropList[] {
    return (['soon', 'later'] as const).map((list) => {
      const s = section(list)
      // De rijen liggen strak onder elkaar. Hun eigen y telt niet: de sleeplaag eromheen gooit die in de war
      let top = s.top + s.inner
      return {
        list,
        bottom: s.top + s.height,
        rows: latest.current[list].map((t) => {
          const row = { id: t.id, top, height: rows.current.get(t.id) ?? 0 }
          top += row.height
          return row
        }),
      }
    })
  }

  function locate() {
    const l = live.current
    if (!l.dragging) return
    const place = dropPlace(places(), l.y + l.offset, l.dragging.todo.id)
    if (!place || (place.list === l.dragging.list && place.beforeId === l.dragging.beforeId)) return
    l.dragging = { ...l.dragging, ...place }
    setDragging(l.dragging)
    haptic()
  }

  function follow() {
    const l = live.current
    if (!l.dragging) return
    // Pas als je naar de rand toe beweegt; oppakken vlak bij de knoppenbalk schuift nog niets
    const step = l.y < Math.min(EDGE_ZONE, l.from - NUDGE) ? -8 : l.y > Math.max(screen - EDGE_ZONE - 40, l.from + NUDGE) ? 8 : 0
    const to = Math.max(0, Math.min(l.max, l.offset + step))
    if (step && to !== l.offset) {
      l.offset = to
      scroll.current?.scrollTo({ y: to, animated: false })
      locate()
    }
    l.frame = requestAnimationFrame(follow)
  }

  function finish(keep: boolean) {
    const l = live.current
    cancelAnimationFrame(l.frame)
    const done = l.dragging
    if (!done) return
    l.dragging = null
    l.ended = Date.now()
    setDragging(null)
    const list = latest.current[done.todo.list]
    const next = list[list.findIndex((t) => t.id === done.todo.id) + 1]?.id ?? null
    if (keep && (done.list !== done.todo.list || done.beforeId !== next)) onDrop(done)
  }
  useEffect(() => () => cancelAnimationFrame(live.current.frame), [])

  /** Eén gebaar per taak, dat blijft. Een nieuw gebaar bij elke keer tekenen kost op Android per regel een rondje langs het toestel. */
  const gestures = useRef(new Map<string, { done: boolean; pan: ReturnType<typeof Gesture.Pan> }>())
  function gesture({ id, list, done }: Todo) {
    // Per lijst een eigen: dezelfde op twee plekken tegelijk kan niet, en bij het verhuizen is dat even zo
    const key = `${list} ${id}`
    const known = gestures.current.get(key)
    if (known?.done === done) return known.pan
    const pan = Gesture.Pan()
      .runOnJS(true)
      .enabled(!done)
      .activateAfterLongPress(HOLD)
      .onStart((e) => act.current.start(id, e.absoluteY))
      .onUpdate((e) => act.current.move(e.absoluteY))
      .onFinalize((_e, ok) => act.current.finish(ok))
    gestures.current.set(key, { done, pan })
    return pan
  }
  function start(id: string, at: number) {
    const l = live.current
    const todo = [...latest.current.soon, ...latest.current.later].find((t) => t.id === id)
    if (!todo) return
    const list = latest.current[todo.list]
    l.y = at
    l.from = at
    y.set(at)
    l.dragging = { todo, list: todo.list, beforeId: list[list.findIndex((t) => t.id === id) + 1]?.id ?? null }
    setDragging(l.dragging)
    haptic('success')
    l.frame = requestAnimationFrame(follow)
  }
  function move(at: number) {
    live.current.y = at
    y.set(at)
    locate()
  }
  /** De gebaren blijven staan, dus die vragen hier steeds naar de laatste versie. */
  const act = useRef({ start, move, finish })
  act.current = { start, move, finish }

  return {
    dragging,
    y,
    /** Loslaten na slepen is geen tik. */
    tapped: () => !live.current.dragging && Date.now() - live.current.ended > 250,
    gesture,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
      live.current.offset = contentOffset.y
      live.current.max = Math.max(0, contentSize.height - layoutMeasurement.height)
    },
    onContentSize: (_w: number, height: number) => (live.current.max = Math.max(0, height - screen)),
    onSection: (list: ListId) => (e: LayoutChangeEvent) => {
      const { y: top, height } = e.nativeEvent.layout
      Object.assign(section(list), { top, height })
    },
    onInner: (list: ListId) => (e: LayoutChangeEvent) => void (section(list).inner = e.nativeEvent.layout.y),
    onRow: (id: string) => (e: LayoutChangeEvent) => void rows.current.set(id, e.nativeEvent.layout.height),
  }
}
export type Drag = ReturnType<typeof useDrag>
