import { Pill, Round } from '@mini/shared/ui/Buttons'
import type { IconName } from '@mini/shared/ui/icons'
import { useRouter } from 'expo-router'

const TABS = [
  ['/', 'Vandaag', 'puls'],
  ['/sporten', 'Sporten', 'sport'],
  ['/verloop', 'Verloop', 'staven'],
] as const satisfies [string, string, IconName][]
type Plek = (typeof TABS)[number][0]

/** De drie schermen. Terug gaat altijd eerst naar Vandaag. */
export function Balk({ nu }: { nu: Plek }) {
  const router = useRouter()
  const ga = (doel: Plek) => (doel === '/' ? router.dismissTo('/') : nu === '/' ? router.push(doel) : router.replace(doel))
  return TABS.map(([doel, naam, icoon]) =>
    doel === nu ? <Pill key={doel} label={naam} icon={icoon} accessibilityState={{ selected: true }} /> : <Round key={doel} label={naam} icon={icoon} onPress={() => ga(doel)} style={{ width: 74 }} />,
  )
}
