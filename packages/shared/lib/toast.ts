import { createStore } from './store'

export interface Toast {
  id: number
  text: string
  action?: { label: string; run: () => void }
  /** `lijst` = geel, voor iets wat naar de boodschappen is gegaan. */
  tone?: 'lijst'
  /** Bovenaan, want onderaan staat Claude zelf als je ertegen praat. */
  claude?: boolean
}

export const currentToast = createStore<Toast | null>(null)
let n = 0
let timer: ReturnType<typeof setTimeout> | undefined

export function toast(text: string, action?: Toast['action'], ms = 3500, tone?: Toast['tone'], claude?: boolean) {
  clearTimeout(timer)
  const id = ++n
  currentToast.set({ id, text, action, tone, claude })
  timer = setTimeout(() => dismissToast(id), ms)
}

/** Melding met een weg terug; blijft wat langer staan. */
export const toastUndo = (text: string, run: () => void, ms = 6000) => toast(text, { label: 'Zet terug', run }, ms)

/**
 * Met een id alleen als die melding er nog staat: de knop kan intussen een nieuwe hebben opgeroepen.
 * Zonder id maakt dit plaats voor een paneel; een melding van Claude staat bovenaan en mag dan blijven.
 */
export function dismissToast(id?: number) {
  const now = currentToast.get()
  if (id === undefined ? now?.claude : now?.id !== id) return
  clearTimeout(timer)
  currentToast.set(null)
}
