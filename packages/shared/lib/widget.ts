import { samen, type Deel } from '@mini/samen'
import { Beeld, type BeeldStand } from '@mini/samen/widgets/Beeld'
import { Lijst, type LijstStand, type Vast } from '@mini/samen/widgets/Lijst'
import { Strook, type StrookStand } from '@mini/samen/widgets/Strook'
import { createWidget, widgetsDirectory } from 'expo-widgets'
import { Image } from 'react-native'

export const drawing = (name: string, width: number, height: number, parts: Deel[]) => samen!.teken(`${widgetsDirectory}${name}.png`, width, height, parts)
/** Een plaatje uit de app, als onderdeel voor `drawing`. */
export const picture = (module: number) => Image.resolveAssetSource(module as never)!.uri

const shapes = { lijst: Lijst, strook: Strook, beeld: Beeld }
type States = { lijst: LijstStand; strook: StrookStand; beeld: BeeldStand }

/** Maakt de widget aan en zorgt dat zijn naam, icoon en adres er altijd bij staan. De naam staat ook in app.config.js. */
export function widget<K extends keyof States>(name: string, kind: K, look: Omit<Vast, 'icoon'> & { icon: number }) {
  const { icon, ...fixed } = look
  const made = createWidget<States[K]>(name, shapes[kind] as never)
  let vast: Promise<Vast> | null = null
  return {
    name,
    /** Wat er nu op het beginscherm staat, met wat daar is aangetikt. */
    state: () => JSON.parse(samen!.widgetStand(name) ?? 'null') as States[K] | null,
    async show(state: Omit<States[K], 'vast'>) {
      vast ??= drawing('icoon', 46, 46, [{ beeld: picture(icon), maat: 46 }]).then((icoon) => ({ ...fixed, icoon }))
      // Android weigert velden die op undefined staan
      made.updateSnapshot(JSON.parse(JSON.stringify({ ...state, vast: await vast })))
    },
  }
}
