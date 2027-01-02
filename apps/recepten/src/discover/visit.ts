import { toast, toastUndo } from '@mini/shared/lib/toast'
import * as Browser from 'expo-web-browser'
import { AppState } from 'react-native'
import { isKept, keep, type Find } from './store'

const sorry = () => toast('De site kon niet worden geopend.')

/** Opent een site boven op de app; met terug ben je weer waar je was. */
export const openSite = (url: string) => Browser.openBrowserAsync(url, { showTitle: true, enableDefaultShareMenuItem: true }).catch(sorry)

let asked: { find: Find; left: boolean } | null = null
AppState.addEventListener('change', (state) => {
  if (!asked) return
  if (state !== 'active') return void (asked.left = true)
  if (!asked.left) return
  const { find } = asked
  asked = null
  if (!isKept(find)) toast(`Bevalt ${find.title}?`, { label: 'Bewaar', run: () => keepWithUndo(find) }, 12_000)
})

/** Opent een gevonden recept op de site zelf. Kom je terug, dan vraagt de app of je hem wilt bewaren. */
export async function visit(find: Find) {
  asked = { find, left: false }
  await openSite(find.source_url)
}

export function keepWithUndo(find: Find) {
  const { had, undo } = keep(find)
  if (had) toast('Dit staat al bij je recepten')
  else toastUndo('Staat bij je recepten', undo)
}
