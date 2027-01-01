import 'expo-sqlite/localStorage/install'
import { useEffect } from 'react'
import { onActive } from '../lib/platform'
import { initSession, useSession } from '../lib/session'
import { createStore, useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { describeActions, Refusal, runAction, type AnyAction } from './define'

/**
 * De lijn tussen Claude en deze app. De connector zet een opdracht klaar in `app_commands`; de app pakt hem op,
 * voert hem uit waar je bij zit en schrijft het antwoord terug. De connector wist de regel zodra hij het antwoord heeft.
 */
interface Command {
  id: string
  action: string
  input: unknown
  /** Zoveel seconden stond hij klaar, volgens de klok van de server. */
  waited: number
}
interface Owner {
  app: string
  userId: string
  actions: readonly AnyAction[]
}

const SETTING = 'mini:claude-bedient'
/** Langer geleden gevraagd dan dit: de app was dicht, en je hebt misschien al iets anders gedaan. */
const LATE = 15

/** Staat aan tot je hem uitzet; een app met gevoelige gegevens begint uit, zie `offAtFirst`. */
const allowed = createStore(localStorage.getItem(SETTING) !== 'uit')
/** Heeft deze app een lijst met acties en een account? Dan kan Claude hem bedienen. */
const linked = createStore(false)
let owner: Owner | null = null
let busy: Promise<void> | null = null
let again = false

const mine = (o: Owner) => ({ user_id: o.userId, app: o.app })

/** Vertelt de connector wat deze versie van de app kan. */
async function publish(o: Owner) {
  if (allowed.get()) await supabase!.from('app_actions').upsert({ ...mine(o), actions: describeActions(o.actions) })
  else await supabase!.from('app_actions').delete().match(mine(o))
}

async function perform(o: Owner, c: Command) {
  let answer: { status: 'done' | 'failed'; result: unknown }
  try {
    const done = await runAction(o.actions, c.action, c.input, { late: c.waited > LATE })
    answer = { status: 'done', result: done.result ?? null }
    if (done.said) toast(`Claude ${done.said}`, done.back && { label: done.back.label, run: () => void done.back!.run() }, 7000, undefined, true)
  } catch (error) {
    answer = { status: 'failed', result: error instanceof Refusal ? error.message : 'Dat lukte niet in de app.' }
  }
  if (o.actions.find((a) => a.name === c.action)?.live) {
    await tell(c.id, answer)
    answer = { ...answer, result: null }
  }
  await supabase!.from('app_commands').update(answer).eq('id', c.id)
}

/** Rechtstreeks naar de connector, die hierop wacht. Alleen wie de opdracht kent, kent de naam van dit kanaal; Supabase bewaart zo'n bericht niet. */
async function tell(id: string, answer: object) {
  const channel = supabase!.channel(`antwoord:${id}`)
  try {
    await channel.httpSend('antwoord', answer)
  } catch {
    // De connector zegt dan zelf dat het antwoord niet aankwam
  } finally {
    void supabase!.removeChannel(channel)
  }
}

/** Voert uit wat er klaarstaat, op volgorde en één tegelijk. */
function work(): Promise<void> {
  again = true
  return (busy ??= (async () => {
    try {
      while (again && owner && allowed.get()) {
        again = false
        const o = owner
        // Oppakken gebeurt in één keer op de server: nooit twee keer uitgevoerd, ook niet op twee toestellen
        const { data } = await supabase!.rpc('claim_app_commands', { p_app: o.app })
        for (const c of (data ?? []) as Command[]) await perform(o, c)
      }
    } catch {
      // Geen verbinding: bij het volgende teken van leven kijken we weer
    } finally {
      busy = null
    }
  })())
}

/** Voor een app met gevoelige gegevens: Claude mag er pas bij als je de schakelaar zelf aanzet. Roep dit aan voor de schil. */
export const offAtFirst = () => allowed.set(localStorage.getItem(SETTING) === 'aan')

/** Eén keer per app, in de schil. `actions` is een vaste lijst; zonder lijst of account staat de lijn stil. */
export function useClaudeLine(app: string, actions: readonly AnyAction[] | undefined) {
  const on = useStore(allowed)
  const { userId } = useSession()
  useEffect(() => void initSession(), [])
  useEffect(() => {
    linked.set(!!supabase && !!userId && !!actions)
    if (!supabase || !userId || !actions) return
    const me: Owner = { app, userId, actions }
    owner = me
    void publish(me)
    if (!on) return () => void (owner = null)
    // Ook luisteren als Claude over de app heen staat: dan is de app niet "active", maar wel in beeld
    const channel = supabase
      .channel(`claude:${app}:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'app_commands', filter: `user_id=eq.${userId}` }, () => void work())
      .subscribe((state) => {
        if (state !== 'SUBSCRIBED') return
        void work()
        // Supabase luistert pas even later echt mee; dit vangt wat daartussen viel
        setTimeout(() => void work(), 3000)
      })
    const off = onActive(() => void work())
    return () => {
      owner = null
      off()
      void supabase!.removeChannel(channel)
    }
  }, [app, actions, userId, on])
}

export const useClaudeLinked = () => useStore(linked)
export const useClaudeAllowed = () => useStore(allowed)
export function setClaudeAllowed(on: boolean) {
  allowed.set(on)
  localStorage.setItem(SETTING, on ? 'aan' : 'uit')
}
