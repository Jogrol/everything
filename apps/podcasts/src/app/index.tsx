import { toast } from '@mini/shared/lib/toast'
import { Pill } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Screen } from '@mini/shared/ui/Screen'
import { Title } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Het beginpunt: vervang de lege kaart door de held van deze app. Zie de handleiding, "Een nieuwe app maken". */
export default function Start() {
  const insets = useSafeAreaInsets()
  const { claudeButton, claudeSheet } = useClaudeControl()
  return (
    <Screen
      ground={color.podcastsGrond}
      fade={color.podcastsGrond}
      bar={<Pill label="Toevoegen" icon="plus" onPress={() => toast('Dit doet nog niets.')} />}
      sheets={claudeSheet}
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 16, paddingBottom: aboveBar(insets.bottom), gap: 21 }}>
        <Title size={38} style={{ marginHorizontal: 4 }}>
          Podcasts
        </Title>
        <EmptyCard title="Nog niets" text="Hier komt wat je het eerst wilt zien." />
        {claudeButton}
      </ScrollView>
    </Screen>
  )
}
