import { isStandalone } from './platform'
import { toast } from './toast'

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>
}

/** In een gewoon browsertabblad: bied één keer per bezoek aan om de app op het beginscherm te zetten. */
export function offerInstall(name: string) {
  if (isStandalone) return
  window.addEventListener(
    'beforeinstallprompt',
    (e) => {
      e.preventDefault()
      toast(`Zet ${name} op je beginscherm`, { label: 'Doe maar', run: () => (e as InstallPrompt).prompt() }, 12000)
    },
    { once: true },
  )
}
