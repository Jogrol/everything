import { Pill, Round } from '@mini/shared/ui/Buttons'
import { color } from '@mini/shared/ui/theme'
import { router } from 'expo-router'
import { open } from '../blad'

/** Links de instellingen, midden de andere helft van de app, rechts wat je bewaarde. */
export function Balk({ op }: { op: 'stroom' | 'buurt' | 'bewaard' }) {
  return (
    <>
      <Round label="Instellingen" icon="schuif" onPress={() => open({ soort: 'instellingen' })} />
      {op === 'stroom' ? <Pill label="In de buurt" icon="plek" onPress={() => router.navigate('/buurt')} /> : <Pill label="Ontdekken" icon="doek" onPress={() => router.dismissTo('/')} />}
      <Round label="Bewaard" icon="hart" accessibilityState={{ selected: op === 'bewaard' }} fill={op === 'bewaard' ? color.doek : undefined} onPress={() => op !== 'bewaard' && router.navigate('/bewaard')} />
    </>
  )
}
