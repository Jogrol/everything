import { createStore } from './store'

export interface Toast {
  id: number
  text: string
  action?: { label: string; run: () => void }
}

export const currentToast = createStore<Toast | null>(null)
let n = 0
let timer: ReturnType<typeof setTimeout> | undefined

export function toast(text: string, action?: Toast['action'], ms = 3500) {
  clearTimeout(timer)
  currentToast.set({ id: ++n, text, action })
  timer = setTimeout(dismissToast, ms)
}

export function dismissToast() {
  clearTimeout(timer)
  currentToast.set(null)
}
