import { useStore } from '@mini/shared/lib/store'
import { useRecipes } from '@mini/shared/recipes/store'
import { Segment } from '@mini/shared/ui/Buttons'
import { EDGE } from '@mini/shared/ui/theme'
import { isoDate } from '@mini/shared/todos/dates'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { onActive } from '@mini/shared/lib/platform'
import { finds, off, refill, visible } from '../discover/store'

/** Zoveel ruimte nemen de tabs in, onder de bovenrand van de telefoon. */
export const TABS = 74
const NONE: string[] = []

/** Je eigen recepten en wat er te ontdekken is, naast elkaar. */
export function Tabs({ at }: { at: 'mijn' | 'ontdek' }) {
  const router = useRouter()
  const { top } = useSafeAreaInsets()
  const { all, loading } = useRecipes()
  const today = isoDate(new Date())
  const fresh = visible(useStore(finds), all, useStore(off), NONE).filter((f) => f.day === today).length

  // Pas als je eigen recepten er zijn, want wat je al hebt hoeft er niet bij
  useEffect(() => {
    if (loading) return
    void refill()
    return onActive(() => void refill())
  }, [loading])

  const go = (to: 'mijn' | 'ontdek') => {
    if (to === 'ontdek') router.push('/ontdek')
    else if (router.canGoBack()) router.back()
    else router.replace('/')
  }
  return (
    <View style={{ marginTop: top + 10, marginHorizontal: EDGE }}>
      <Segment
        tabs
        tall
        value={at}
        onChange={go}
        options={[
          ['mijn', 'Mijn recepten'],
          ['ontdek', fresh ? `Ontdek  ${fresh}` : 'Ontdek', fresh ? `Ontdek, ${fresh} nieuw vandaag` : 'Ontdek'],
        ]}
      />
    </View>
  )
}
