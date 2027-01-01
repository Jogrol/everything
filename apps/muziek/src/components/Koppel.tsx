import { toast } from '@mini/shared/lib/toast'
import { Title, Txt } from '@mini/shared/ui/Text'
import { useFrame } from '@mini/shared/ui/useFrame'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isProef, logIn } from '../spotify/inlog'
import { GroteKnop } from './Basis'
import { usePalet } from './kleur'
import { MiniPlaat } from './MiniPlaat'

/** Alleen de eerste keer. */
export function Koppel() {
  const k = usePalet()
  const { width, height } = useFrame()
  const { bottom } = useSafeAreaInsets()
  const d = Math.min(470, height * 0.62)
  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: k.grond }}>
      <StatusBar style={k.donker ? 'light' : 'dark'} />
      <View style={{ position: 'absolute', left: width * 0.11, top: -d * 0.2 }}>
        <MiniPlaat maat={d} kl="#E3E5E4" zacht="#CDD1D0" draait />
      </View>
      <View style={{ position: 'absolute', left: 22, right: 22, bottom: bottom + 26 }}>
        <Title size={42} color={k.ink}>
          Leg Spotify op de draaitafel
        </Title>
        <Txt color={k.sub} style={{ marginTop: 16, marginBottom: 26 }}>
          Log één keer in. Je afspeellijsten en albums staan er dan meteen in en de Spotify-app speelt de muziek. Je hebt Spotify Premium nodig.
        </Txt>
        <GroteKnop naam="spotify" tekst={isProef ? 'Bekijk met verzonnen platen' : 'Koppel Spotify'} doe={() => void logIn().catch(() => toast('De inlogpagina van Spotify ging niet open.'))} stijl={{ height: 62, borderRadius: 31 }} />
      </View>
    </View>
  )
}
