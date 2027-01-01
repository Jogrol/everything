import type { LijstStand, Vinkje } from '@mini/samen/widgets/Lijst'
import { samen } from '@mini/samen'
import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'
import { AppState } from 'react-native'
import { getCollection, type Collection } from './collection'
import { record } from './log'
import { followLogin, initSession, session } from './session'
import { isDemo } from './supabase'
import type { Row } from './types'
import type { widget } from './widget'

/**
 * Widgets op het beginscherm. Android tekent ze zonder dat de app draait, uit wat hier het laatst is bewaard.
 * Ze worden bijgewerkt als de gegevens veranderen, ongeveer elk half uur, en meteen na een tik.
 */
const TASK = 'mini-widgets'

/** Laat de achtergrondtaak van deze app `work` doen, en zet hem klaar. */
export function onBackground(work: () => Promise<void>) {
  TaskManager.defineTask(TASK, async () => {
    try {
      await work()
      return BackgroundTask.BackgroundTaskResult.Success
    } catch (e) {
      record('widgets mislukt', String(e))
      return BackgroundTask.BackgroundTaskResult.Failed
    }
  })
  BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 30 }).catch((e) => record('widgets niet aangezet', String(e)))
}

interface Feed<T extends Row> {
  table: string
  /** Tekent de widgets. `late`: tijd van de gegevens, als ophalen niet lukte. */
  draw: (rows: T[], late: string | undefined) => Promise<void>
  /** Alleen voor een lijst waar je in kunt afvinken. */
  list?: {
    widget: ReturnType<typeof widget<'lijst'>>
    /** De regels op volgorde, met alles wat open staat; `show` zijn regels die erin moeten blijven. */
    state: (rows: T[], show: string[]) => Omit<LijstStand, 'vast' | 'wacht'>
    isDone: (row: T) => boolean
    setDone: (done: boolean) => Partial<T>
  }
}

const clock = (ms: number) => new Date(ms).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })

/** Houdt de widgets van één tabel uit Thuis bij. */
export function feedWidgets<T extends Row>({ table, draw, list }: Feed<T>) {
  if (!samen) return
  /** Net afgevinkt in de widget: dat blijft nog even staan, zodat je het terug kunt zetten. */
  let keep: string[] = []
  let busy: Promise<unknown> = Promise.resolve()
  /** Eén tegelijk, anders schrijven ze over elkaar heen. */
  const queue = (run: () => Promise<void>) => {
    const next = busy.then(run)
    busy = next.catch(() => {})
    return next
  }

  async function paint(col: Collection<T>, done: Vinkje[] = [], late?: string) {
    const rows = col.items.get()
    await draw(rows, late)
    if (!list) return
    const state = list.state(rows, keep)
    // Wat intussen is aangetikt blijft aangetikt, en gaat in de volgende ronde mee
    const waiting = (list.widget.state()?.wacht ?? []).filter((w) => !done.some((d) => d.id === w.id && d.af === w.af))
    const rijen = state.rijen?.map((r) => ({ ...r, af: waiting.find((w) => w.id === r.id)?.af ?? r.af }))
    const shift = waiting.reduce((n, w) => {
      const row = rows.find((r) => r.id === w.id)
      return row && list.isDone(row) !== w.af ? n + (w.af ? -1 : 1) : n
    }, 0)
    await list.widget.show({ ...state, rijen, aantal: (state.aantal ?? 0) + shift, van: late, wacht: waiting })
  }

  /** Bewaart wat in de widget is aangetikt. Wat niet lukt, blijft staan voor de volgende keer. */
  async function save(col: Collection<T>) {
    const waiting = list?.widget.state()?.wacht ?? []
    if (!waiting.length) return []
    if (waiting.some((w) => !col.items.get().some((r) => r.id === w.id))) await col.refresh()
    const row = (id: string) => col.items.get().find((r) => r.id === id)
    for (const w of waiting) {
      const now = row(w.id)
      if (now && list!.isDone(now) !== w.af) await col.update(w.id, list!.setDone(w.af))
    }
    const done = waiting.filter((w) => !row(w.id) || list!.isDone(row(w.id)!) === w.af)
    if (done.length) keep = list!.widget.state()?.rijen?.map((r) => r.id) ?? []
    return done
  }

  async function work() {
    await initSession()
    await followLogin()
    const { household } = session.get()
    if (!household) {
      if (session.get().userId) throw new Error('geen huishouden')
      return
    }
    const col = getCollection<T>(table, household.id)
    await queue(async () => {
      const done = await save(col)
      if (!done.length) keep = []
      const before = col.fetched.get()
      await col.refresh()
      const fresh = isDemo || col.fetched.get() > before
      const last = Number(localStorage.getItem('mini:widgets-om')) || 0
      if (fresh) localStorage.setItem('mini:widgets-om', String(Date.now()))
      await paint(col, done, fresh || !last ? undefined : clock(last))
    })
  }
  onBackground(work)

  // Met de app open volgen de widgets elke wijziging
  let stop: (() => void) | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let id: string | undefined
  const follow = () => {
    const now = session.get().household?.id
    if (now === id) return
    id = now
    stop?.()
    stop = null
    clearTimeout(timer)
    if (!now) return
    const col = getCollection<T>(table, now)
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => queue(() => paint(col)).catch((e) => record('widget tekenen mislukt', String(e))), 400)
    }
    const offs = [col.items.subscribe(soon), col.fetched.subscribe(soon)]
    stop = () => offs.forEach((off) => off())
    if (col.items.get().length) soon()
  }
  session.subscribe(follow)
  follow()
  AppState.addEventListener('change', (state) => {
    if (state === 'active') work().catch((e) => record('widgets mislukt', String(e)))
  })
}
