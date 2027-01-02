import { useStable } from '@mini/shared/lib/stable'
import { isDemo } from '@mini/shared/lib/supabase'
import { dismissToast } from '@mini/shared/lib/toast'
import { useViewing } from '@mini/shared/lib/viewing'
import { useMembers } from '@mini/shared/todos/members'
import { byPosition, lists, type ListId, type Todo } from '@mini/shared/todos/model'
import { useTodoNotices, useTodos } from '@mini/shared/todos/store'
import { BarPart } from '@mini/shared/ui/Bar'
import { Check, Pill, Quiet } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { useClaudeSheet } from '@mini/shared/ui/ClaudeOption'
import { Appear, shift, spring } from '@mini/shared/ui/motion'
import { NotLoaded } from '@mini/shared/ui/NotLoaded'
import { Screen } from '@mini/shared/ui/Screen'
import { askSignOut } from '@mini/shared/ui/SignOut'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { Waiting } from '@mini/shared/ui/Waiting'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Choice } from '../components/Choice'
import { SurpriseSheet } from '../components/SurpriseSheet'
import { TaskRow } from '../components/TaskRow'
import { TaskSheet, type Editing } from '../components/TaskSheet'
import { useDrag } from '../components/useDrag'
import { useToday } from '../components/useToday'

/** Zo lang blijft een afgevinkte taak nog even staan. */
const LINGER = 450
const hints: Record<ListId, string> = { soon: 'Niets op de planning. Lekker.', later: 'Houd een taak vast en sleep hem hierheen.' }
const words = ['nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen']

export default function TasksScreen() {
  const todos = useTodos()
  useTodoNotices()
  const { people, shared, nameOf } = useMembers()
  const today = useToday()
  const insets = useSafeAreaInsets()
  const { height } = useFrame()
  const router = useRouter()
  const { start, id, voor } = useLocalSearchParams<{ start?: string; id?: string; voor?: string }>()
  const scroll = useRef<ScrollViewInstance>(null)

  const [filter, setFilter] = useState('all')
  const [expanded, setExpanded] = useState<string[]>([])
  const [showDone, setShowDone] = useState(false)
  const [leaving, setLeaving] = useState<string[]>([])
  const [editing, setEditing] = useState<Editing | null>(null)
  const [sheet, setSheet] = useState<'task' | 'surprise' | null>(null)
  const [pick, setPick] = useState<{ id: string | null; roll: number }>({ id: null, roll: 0 })

  const picked = todos.todos.find((t) => t.id === pick.id) ?? null
  const opened = sheet === 'surprise' ? picked : sheet === 'task' && editing && 'todo' in editing ? editing.todo : null
  const { claudeButton, claudeSheet } = useClaudeSheet()
  useViewing(opened ? 'taak' : 'lijst', opened?.id)

  // Valt het huishouden terug tot één, dan mag een oud filter niets verstoppen
  const who = shared ? filter : 'all'
  const matches = (t: Todo) => who === 'all' || (who === 'together' ? !t.assignee : t.assignee === who)
  const shownIn = (list: ListId) =>
    [...todos.inList(list), ...todos.done.filter((t) => t.list === list && leaving.includes(t.id))].filter(matches).sort(byPosition)
  const shown = { soon: shownIn('soon'), later: shownIn('later') }
  const done = todos.done.filter((t) => !leaving.includes(t.id))
  const open = [...todos.inList('soon'), ...todos.inList('later')]
  const empty = !open.length && !leaving.length
  const later = shown.later.filter((t) => !t.done)

  const drag = useDrag({ scroll, screen: height, shown, onDrop: (d) => todos.move(d.todo.id, d.list, d.beforeId) })
  const { dragging } = drag

  function show(what: Editing) {
    dismissToast()
    setEditing(what)
    setSheet('task')
  }
  const add = () => show({ assignee: people.some(([id]) => id === who) ? who : null })
  function surprise() {
    if (!later.length) return
    const others = later.filter((t) => t.id !== pick.id)
    const pool = others.length ? others : later
    propose(pool[Math.floor(Math.random() * pool.length)]!.id)
  }
  function propose(id: string) {
    dismissToast()
    setPick({ id, roll: pick.roll + 1 })
    setSheet('surprise')
  }

  // Vanuit het snelmenu op het beginscherm, of door Claude; wacht op de taken, want anders valt er niets te kiezen
  useEffect(() => {
    if (!start || (start !== 'toevoegen' && todos.loading)) return
    router.setParams({ start: undefined, id: undefined, voor: undefined })
    if (start === 'toevoegen') add()
    if (start === 'verras') id ? propose(id) : surprise()
    const todo = start === 'taak' && todos.todos.find((t) => t.id === id)
    if (todo) show({ todo })
    if (start === 'lijst' || start === 'afgerond') {
      setSheet(null)
      if (voor) setFilter(voor)
      if (start === 'afgerond') setShowDone(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, todos.loading])

  function toggle(t: Todo) {
    if (!drag.tapped()) return
    if (!t.parent_id && !t.done) {
      setLeaving((now) => [...now, t.id])
      setTimeout(() => setLeaving((now) => now.filter((id) => id !== t.id)), LINGER)
    }
    todos.toggle(t)
  }

  /** Eén plek omhoog of omlaag, of naar de andere lijst. */
  function nudge(t: Todo, action: string) {
    const list = shown[t.list]
    const i = list.findIndex((x) => x.id === t.id)
    if (action === 'up' && i > 0) todos.move(t.id, t.list, list[i - 1]!.id)
    if (action === 'down' && i < list.length - 1) todos.move(t.id, t.list, list[i + 2]?.id ?? null)
    if (action === 'other') todos.move(t.id, t.list === 'soon' ? 'later' : 'soon', null)
  }

  const late = open.filter((t) => t.due_date && t.due_date < today).length
  const due = open.filter((t) => t.due_date === today).length
  const summary = [late && `${words[late] ?? late} te laat`, due && `${words[due] ?? due} voor vandaag`].filter(Boolean).join(', ').replace(/^één/, 'eén')

  const tick = useStable(toggle)
  const openTask = useStable((t: Todo) => void (drag.tapped() && show({ todo: t })))
  const expand = useStable((t: Todo) => void (drag.tapped() && setExpanded((now) => (now.includes(t.id) ? now.filter((id) => id !== t.id) : [...now, t.id]))))
  const move = useStable(nudge)
  const row = (t: Todo, live: boolean) => (
    <TaskRow
      todo={t}
      steps={todos.stepsOf(t.id)}
      today={today}
      who={shared && t.assignee ? nameOf(t.assignee) : undefined}
      expanded={live && expanded.includes(t.id)}
      onToggle={tick}
      onOpen={openTask}
      onExpand={live ? expand : undefined}
      onNudge={live ? move : undefined}
    />
  )

  return (
    <Screen
      ground={color.takenGrond}
      fade={color.takenGrond}
      bar={
        <>
          <BarPart show={later.length > 0}>
            <Pill label="Verras me" icon="dobbel" fill="transparent" ink={color.taken} onPress={surprise} />
          </BarPart>
          <Pill label="Toevoegen" icon="plus" onPress={add} />
        </>
      }
      sheets={
        <>
          <TaskSheet open={sheet === 'task'} onClose={() => setSheet(null)} editing={editing} todos={todos} today={today} people={shared ? people : []} />
          <SurpriseSheet
            open={sheet === 'surprise' && !!picked}
            onClose={() => setSheet(null)}
            todo={picked}
            steps={picked ? todos.stepsOf(picked.id) : []}
            today={today}
            roll={pick.roll}
            onAgain={later.length > 1 ? surprise : undefined}
            onDo={(t) => {
              setSheet(null)
              todos.promote(t)
            }}
          />
          {claudeSheet}
        </>
      }
    >
      <ScrollView
        ref={scroll}
        scrollEnabled={!dragging}
        onScroll={drag.onScroll}
        onContentSizeChange={drag.onContentSize}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: EDGE, paddingBottom: aboveBar(insets.bottom) + 20, gap: 21 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingHorizontal: 4 }}>
          <Title size={38}>Taken</Title>
          {!!summary && (
            <Txt size={16} color={color.soft} style={{ marginTop: 7 }}>
              {summary.charAt(0).toUpperCase() + summary.slice(1)}
            </Txt>
          )}
        </View>

        <Waiting count={todos.waiting} />

        {shared && <Choice options={[['all', 'Alles'], ...people, ['together', 'Samen']]} value={filter} onChange={setFilter} />}

        {empty && todos.missing && <NotLoaded title="Je taken laden niet" retry={todos.refresh} />}
        {empty && !todos.loading && !todos.missing && (
          <EmptyCard
            title={done.length ? 'Alles is gedaan' : 'Nog geen taken'}
            text={done.length ? 'Er staat niets meer open.' : 'Zet hier neer wat er in huis moet gebeuren. Wat kan wachten, gaat naar Later.'}
          />
        )}

        {!empty &&
          lists.map(([id, title]) => (
            <Animated.View key={id} layout={shift} onLayout={drag.onSection(id)}>
              <SectionHead title={title} count={shown[id].filter((t) => !t.done).length} ink={color.takenKop} />
              <Animated.View layout={shift} style={styles.shade} onLayout={drag.onInner(id)}>
                <Animated.View layout={shift} style={styles.group}>
                  {shown[id].map((t, i) => (
                    <GestureDetector key={t.id} gesture={drag.gesture(t)}>
                      <Animated.View
                        collapsable={false}
                        layout={shift}
                        onLayout={drag.onRow(t.id)}
                        style={[styles.row, i > 0 && styles.hair, dragging?.todo.id === t.id && { opacity: 0.28 }]}
                      >
                        {row(t, true)}
                        {dragging?.list === id && dragging.beforeId === t.id && <View style={[styles.drop, { top: 0 }]} />}
                      </Animated.View>
                    </GestureDetector>
                  ))}
                  {!shown[id].length && (
                    <Txt size={16} color={color.soft} style={{ paddingVertical: 20, paddingHorizontal: 18 }}>
                      {hints[id]}
                    </Txt>
                  )}
                  {dragging?.list === id && !dragging.beforeId && <View style={[styles.drop, { bottom: 0 }]} />}
                </Animated.View>
              </Animated.View>
            </Animated.View>
          ))}

        {done.length > 0 && (
          <Animated.View key="afgerond" layout={shift}>
            <SectionHead title="Afgerond" count={done.length} ink={color.takenKop} open={showDone} onToggle={() => setShowDone(!showDone)}>
              {showDone && <Quiet label="Wis" onPress={todos.clearDone} />}
            </SectionHead>
            {showDone && (
              <Appear style={styles.shade}>
                <View style={styles.group}>
                  {done.slice(0, 30).map((t, i) => (
                    <View key={t.id} style={i > 0 && styles.hair}>
                      {row(t, false)}
                    </View>
                  ))}
                </View>
              </Appear>
            )}
          </Animated.View>
        )}

        <Animated.View key="onder" layout={shift}>
          {claudeButton}
          {!isDemo && <Quiet label="Uitloggen" ink={color.faint} onPress={() => askSignOut()} style={{ alignSelf: 'center' }} />}
        </Animated.View>
      </ScrollView>
      {dragging && <Lifted todo={dragging.todo} steps={todos.stepsOf(dragging.todo.id)} y={drag.y} />}
    </Screen>
  )
}

/** De taak onder je vinger. */
function Lifted({ todo, steps, y }: { todo: Todo; steps: Todo[]; y: ReturnType<typeof useDrag>['y'] }) {
  // Komt los van de lijst
  const up = useSharedValue(0)
  useEffect(() => up.set(withSpring(1, spring)), [up])
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() - 33 }, { scale: 0.96 + up.get() * 0.06 }] }))
  return (
    <Animated.View pointerEvents="none" style={[styles.lifted, place]}>
      <Check on={false} fill={color.taken} edge={color.takenRand} share={steps.length ? steps.filter((s) => s.done).length / steps.length : undefined} />
      <Txt weight={550} numberOfLines={1} style={{ flex: 1 }}>
        {todo.title}
      </Txt>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  shade: { borderRadius: radius.group, backgroundColor: color.white, boxShadow: shadow.card },
  group: { borderRadius: radius.group, overflow: 'hidden' },
  row: { overflow: 'hidden' },
  hair: { borderTopWidth: 1, borderTopColor: color.line },
  drop: { position: 'absolute', left: 26, right: 26, height: 3, borderRadius: 2, backgroundColor: color.taken },
  lifted: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 66,
    paddingHorizontal: 14,
    borderRadius: radius.group,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: color.white,
    boxShadow: '0 0 0 0.5px #17191B1A, 0 22px 48px -14px #17191B66',
  },
})
