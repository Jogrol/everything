import { BarTabs } from '@mini/shared/ui/Bar'
import type { IconName } from '@mini/shared/ui/icons'
import { useRouter } from 'expo-router'

const TABS = [
  ['/', 'Ontdekken', 'doek'],
  ['/buurt', 'In de buurt', 'plek'],
  ['/bewaard', 'Bewaard', 'hart'],
] as const satisfies [string, string, IconName][]
type Plek = (typeof TABS)[number][0]

/** De drie schermen. Terug gaat altijd eerst naar Ontdekken. */
export function Balk({ op }: { op: Plek }) {
  const router = useRouter()
  const ga = (doel: Plek) => (doel === '/' ? router.dismissTo('/') : op === '/' ? router.push(doel) : router.replace(doel))
  return <BarTabs tabs={TABS} value={op} onChange={ga} />
}
