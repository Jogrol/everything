import { useState } from 'react'
import { View } from 'react-native'
import { loginApps } from '../lib/apps'
import { countWaiting } from '../lib/collection'
import { signOut } from '../lib/session'
import { createStore, useStore } from '../lib/store'
import { Pill } from './Buttons'
import { Icon } from './Icon'
import { Sheet } from './Sheet'
import { Txt } from './Text'
import { color } from './theme'

/** De apps die één login delen, als rijtje iconen. */
export function LoginApps({ size = 40 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }} accessible accessibilityRole="image" accessibilityLabel={loginApps.map((a) => a.name).join(', ')}>
      {loginApps.map((a) => (
        <View key={a.name} style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: 'center', justifyContent: 'center', backgroundColor: a.fill }}>
          <Icon name={a.icon} size={size * 0.52} color={a.mark} />
        </View>
      ))}
    </View>
  )
}

const asking = createStore<{ before?: () => void } | null>(null)
/** Vraagt eerst of je overal wilt uitloggen. `before` draait vlak voor het uitloggen. */
export const askSignOut = (before?: () => void) => asking.set({ before })

/** Staat in AppRoot, over het hele scherm heen. */
export function SignOutSheet() {
  const ask = useStore(asking)
  const [busy, setBusy] = useState(false)
  const close = () => asking.set(null)
  const waiting = ask ? countWaiting() : 0
  async function leave() {
    if (busy) return
    setBusy(true)
    ask?.before?.()
    try {
      await signOut()
    } finally {
      setBusy(false)
      close()
    }
  }
  return (
    <Sheet
      open={!!ask}
      onClose={close}
      title="Uitloggen"
      footer={
        <View style={{ flex: 1, gap: 10 }}>
          <Pill wide label={busy ? 'Bezig…' : 'Uitloggen'} disabled={busy} onPress={leave} />
          <Pill wide pale label="Blijf ingelogd" onPress={close} />
        </View>
      }
    >
      <Txt color={color.soft} style={{ lineHeight: 24 }}>
        Je logt uit in al deze apps. Je gegevens blijven bewaard. Muziek en Polsslag blijven gekoppeld.
      </Txt>
      {waiting > 0 && (
        <Txt color={color.danger} style={{ lineHeight: 24 }}>
          {waiting === 1 ? 'Eén wijziging is' : `${waiting} wijzigingen zijn`} nog niet verstuurd, omdat er geen bereik was. Log je nu uit, dan kun je die kwijtraken.
        </Txt>
      )}
      <LoginApps size={48} />
    </Sheet>
  )
}
