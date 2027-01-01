import { Quiet } from '@mini/shared/ui/Buttons'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, EDGE, radius, shadow } from '@mini/shared/ui/theme'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { licht } from '../kleuren'

const CLAUDE =
  'Claude kan de instellingen veranderen op de telefoon die bij jou ligt. Het geluid en het beeld gaan versleuteld van de ene telefoon naar de andere, dus Claude hoort en ziet niets. Aanzetten, stoppen en koppelen doe je altijd zelf.'

export function Kies({ bezig, gekoppeld, onBaby, onOuder, onOntkoppel }: { bezig: boolean; gekoppeld: boolean; onBaby: () => void; onOuder: () => void; onOntkoppel: () => void }) {
  const { top, bottom } = useSafeAreaInsets()
  const { claudeButton, claudeSheet } = useClaudeControl(CLAUDE)
  return (
    <Screen ground={licht.ground} toastLift={-60} sheets={claudeSheet}>
      <View style={{ flex: 1, paddingTop: top + 30, paddingBottom: bottom + 8, paddingHorizontal: EDGE, gap: 12 }}>
        <Title size={38} style={{ marginHorizontal: 6, marginBottom: 14 }}>
          {'Waar ligt\ndeze telefoon?'}
        </Title>
        <Rol kop="Bij de baby" tekst="Deze telefoon luistert in de kamer en stuurt het geluid door." icon="baby" vol bezig={bezig} onPress={onBaby} />
        <Rol kop="Bij mij" tekst="Op deze telefoon hoor je de baby." icon="oor" bezig={bezig} onPress={onOuder} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: gekoppeld ? 'space-between' : 'center', paddingHorizontal: 4 }}>
          {gekoppeld && <Quiet label="Opnieuw koppelen" icon="link" ink={licht.soft} onPress={onOntkoppel} />}
          {claudeButton}
        </View>
      </View>
    </Screen>
  )
}

function Rol({ kop, tekst, icon, vol, bezig, onPress }: { kop: string; tekst: string; icon: IconName; vol?: boolean; bezig: boolean; onPress: () => void }) {
  const inkt = vol ? color.white : color.ink
  return (
    <Pressable
      accessibilityRole="button"
      disabled={bezig}
      onPress={onPress}
      style={({ pressed }) => [
        { flex: 1, borderRadius: radius.card, padding: 24, justifyContent: 'space-between', backgroundColor: vol ? color.babyfoon : color.white, boxShadow: shadow.card },
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 },
      ]}
    >
      <Icon name={icon} size={44} stroke={1.4} color={inkt} />
      <View style={{ gap: 10 }}>
        <Title size={38} color={inkt} accessibilityRole="none">
          {kop}
        </Title>
        <Txt color={vol ? licht.zacht : licht.soft}>{tekst}</Txt>
      </View>
    </Pressable>
  )
}
