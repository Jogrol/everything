import { onDeactivated, onUnmounted, watch } from 'vue'

interface Watcher {
  onclose: (() => void) | null
  destroy: () => void
}
const CloseWatcherApi = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher

/**
 * Sluit iets dat over de pagina ligt met de terugknop of -veeg van Android (en Escape),
 * in plaats van een pagina terug te gaan.
 */
export function useBack(isOpen: () => boolean, close: () => void) {
  let stop: (() => void) | null = null

  const release = () => {
    stop?.()
    stop = null
  }

  watch(isOpen, (open) => {
    release()
    if (!open) return
    if (CloseWatcherApi) {
      const watcher = new CloseWatcherApi()
      watcher.onclose = () => {
        stop = null
        close()
      }
      stop = () => watcher.destroy()
    } else {
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
      window.addEventListener('keydown', onKey)
      stop = () => window.removeEventListener('keydown', onKey)
    }
  })
  // De pagina eronder is weg (terugveeg, link): dan hoort dit ook niet te blijven staan
  onDeactivated(() => isOpen() && close())
  onUnmounted(release)
}
