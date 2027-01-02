import Constants from 'expo-constants'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { apps } from './apps'
import { supabase } from './supabase'

/**
 * Logboek om fouten te kunnen naslaan zonder schermafbeeldingen. Staat op het toestel en gaat naar Thuis
 * (tabel `app_log`, alleen leesbaar voor jezelf); Claude leest het met `get_app_log` van de connector.
 * Zet er nooit wachtwoorden, cookies of adressen met parameters in.
 */
export interface Entry {
  at: string
  event: string
  detail: string | null
  /** Welke versie dit opschreef; die kan anders zijn dan de versie die het verstuurt. */
  version?: string
}

const KEY = 'mini:logboek'
const KEEP = 300
const WAIT = 2000
const SPARE = 500
const VERSION = Constants.expoConfig?.version ?? '?'

interface Saved {
  entries: Entry[]
  /** Zoveel van het eind moet nog naar Thuis. */
  unsent: number
}
function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    if (Array.isArray(s?.entries)) return s
  } catch {}
  return { entries: [], unsent: 0 }
}

let log = load()
let owner: { app: keyof typeof apps; userId: string } | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let sending = false

/** Opslaan kan even wachten: bij elke regel het hele logboek wegschrijven houdt de app op, juist als er veel gebeurt. */
let writer: ReturnType<typeof setTimeout> | undefined
function write() {
  clearTimeout(writer)
  writer = undefined
  localStorage.setItem(KEY, JSON.stringify(log))
}

/** `now`: meteen opslaan, voor als de app zo stopt. */
export function record(event: string, detail?: unknown, now = false) {
  const text = detail === undefined ? null : typeof detail === 'string' ? detail : JSON.stringify(detail)
  const entries = [...log.entries, { at: new Date().toISOString(), event: event.slice(0, 60), detail: text?.slice(0, 1000) ?? null, version: VERSION }].slice(-KEEP)
  log = { entries, unsent: Math.min(log.unsent + 1, KEEP) }
  if (now) write()
  else writer ??= setTimeout(write, SPARE)
  clearTimeout(timer)
  timer = setTimeout(sendLog, WAIT)
}

/** Lukt het niet, dan blijft het staan tot de volgende keer. */
export async function sendLog() {
  clearTimeout(timer)
  if (!supabase || !owner || sending || !log.unsent) return
  sending = true
  const count = log.unsent
  const rows = log.entries.slice(-count).map((e) => ({ version: VERSION, ...e, app: owner!.app, user_id: owner!.userId }))
  try {
    const { error } = await supabase.from('app_log').insert(rows)
    if (error) return
    log = { ...log, unsent: Math.max(0, log.unsent - count) }
    write()
  } catch {
  } finally {
    sending = false
  }
  if (log.unsent) timer = setTimeout(sendLog, WAIT)
}

export const logText = () => [`versie ${VERSION}`, ...log.entries.map((e) => [e.at, e.event, e.detail].filter(Boolean).join(' '))].join('\n')

export function forgetLog() {
  clearTimeout(timer)
  clearTimeout(writer)
  writer = undefined
  log = { entries: [], unsent: 0 }
  localStorage.removeItem(KEY)
}

/** Ook wat de app laat stoppen komt erin, en gaat mee zodra hij weer opent. */
type Handler = (error: unknown, fatal?: boolean) => void
const errors = (globalThis as { ErrorUtils?: { getGlobalHandler: () => Handler; setGlobalHandler: (h: Handler) => void } }).ErrorUtils
if (errors) {
  const before = errors.getGlobalHandler()
  errors.setGlobalHandler((error, fatal) => {
    const e = error as Error | undefined
    record(fatal ? 'app gestopt door fout' : 'fout', `${e?.message ?? error}\n${e?.stack ?? ''}`, true)
    before?.(error, fatal)
  })
}
AppState.addEventListener('change', (state) => state !== 'active' && writer && write())
record('app geopend')

/** Eén keer per app, in de schil. */
export function useLogSync(app: keyof typeof apps, userId: string | null) {
  useEffect(() => {
    if (!userId) return
    owner = { app, userId }
    void sendLog()
    const sub = AppState.addEventListener('change', () => void sendLog())
    return () => {
      owner = null
      sub.remove()
    }
  }, [app, userId])
}
