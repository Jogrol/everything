import { toastUndo } from '@mini/shared/lib/toast'
import { Quiet } from '@mini/shared/ui/Buttons'
import { Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import { useRouter } from 'expo-router'
import { Linking, View } from 'react-native'
import { leesLabel, leesplekken } from '../muziek/artikel'
import type { Tip } from '../muziek/ontdek'
import { nietVoorMij } from '../spotify/ontdek'

/** Op de albumpagina: waarom dit op Ontdek staat, de recensie erbij, en weg ermee als het niets is. */
export function Waarom({ tip }: { tip: Tip }) {
  const k = useTone()
  const router = useRouter()
  return (
    <View style={{ marginTop: 10, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: k.line }}>
      <Txt size={16}>{tip.waarom}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}>
        {leesplekken(tip).map((l) => (
          <Quiet key={l.link} icon="link" label={leesLabel(l)} accessibilityRole="link" onPress={() => void Linking.openURL(l.link)} />
        ))}
        <Quiet
          icon="kruis"
          label="Niet voor mij"
          onPress={() => {
            const terug = nietVoorMij(tip.id)
            if (router.canGoBack()) router.back()
            if (terug) toastUndo(`${tip.titel} komt niet meer terug`, terug)
          }}
        />
      </View>
    </View>
  )
}
