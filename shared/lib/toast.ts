import { ref } from 'vue'

export interface Toast {
  id: number
  text: string
  action?: { label: string; run: () => void }
}

export const toasts = ref<Toast[]>([])
let n = 0

export function toast(text: string, action?: Toast['action'], ms = 3500) {
  const t = { id: ++n, text, action }
  toasts.value = [...toasts.value.slice(-1), t]
  setTimeout(() => dismissToast(t.id), ms)
}

export function dismissToast(id: number) {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}
