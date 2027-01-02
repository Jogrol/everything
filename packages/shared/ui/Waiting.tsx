import { useEffect, useState } from 'react'
import { useStore, type Store } from '../lib/store'
import { Txt } from './Text'
import { useTone } from './tone'

/** Gewoon versturen duurt korter; pas daarna is het de moeite van het melden. */
const PATIENCE = 4000

/** Een stille regel zolang wijzigingen op bereik wachten. Zo weet je dat ze bewaard zijn, maar nog niet bij de ander. */
export function Waiting({ count }: { count: Store<number> }) {
  const tone = useTone()
  const n = useStore(count)
  const busy = n > 0
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!busy) return setLate(false)
    const timer = setTimeout(() => setLate(true), PATIENCE)
    return () => clearTimeout(timer)
  }, [busy])
  if (!busy || !late) return null
  return (
    <Txt size={15} color={tone.soft} accessibilityLiveRegion="polite" style={{ paddingHorizontal: 4 }}>
      {n === 1 ? '1 wijziging wacht op bereik' : `${n} wijzigingen wachten op bereik`}
    </Txt>
  )
}
