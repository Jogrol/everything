import { BarTabs } from '@mini/shared/ui/Bar'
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
  return <BarTabs tabs={TABS} value={nu} onChange={ga} />
}
