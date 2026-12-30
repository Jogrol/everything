export const isStandalone = window.matchMedia('(display-mode: standalone)').matches

/** Korte haptische tik (Android). */
export function haptic(kind: 'light' | 'success' | 'warning' = 'light') {
  try {
    navigator.vibrate?.(kind === 'light' ? 8 : kind === 'success' ? [10, 40, 10] : [20, 60, 20])
  } catch {
    /* geen trilmotor */
  }
}

/** Kleur van de statusbalk mee laten lopen met het scherm. */
export function setThemeColor(color: string) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
}
