import { useState } from 'react'
import { Pill } from './Buttons'
import { EmptyCard } from './Cards'

/** In plaats van "nog niets": we weten niet wat er staat, want het laden lukte niet. Probeert het vanzelf ook opnieuw. */
export function NotLoaded({ title, retry }: { title: string; retry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <EmptyCard title={title} text="Er is nu geen verbinding met Thuis. Zodra die er is, staat alles hier.">
      <Pill
        pale
        wide
        label={busy ? 'Bezig…' : 'Probeer opnieuw'}
        disabled={busy}
        onPress={() => {
          setBusy(true)
          void retry().finally(() => setBusy(false))
        }}
      />
    </EmptyCard>
  )
}
