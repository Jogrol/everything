import { onUnmounted, ref, watch } from 'vue'

/** Hoogte (px) van het toetsenbord dat over de pagina ligt, zolang `active` waar is. */
export function useKeyboard(active: () => boolean) {
  const height = ref(0)
  const vv = window.visualViewport

  const update = () => {
    if (vv) height.value = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
  }
  const stop = () => {
    vv?.removeEventListener('resize', update)
    vv?.removeEventListener('scroll', update)
    height.value = 0
  }
  watch(active, (on) => {
    if (!on) return stop()
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)
    update()
  })
  onUnmounted(stop)
  return height
}
