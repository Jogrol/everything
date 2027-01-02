import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Icon } from '@mini/shared/ui/Icon'
import { Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { styles } from './Basis'
import { toon } from './bladStand'

/** Onderaan de bak en de bibliotheek: waar het vandaan komt, en Claude. Zet `claudeSheet` los op de pagina. */
export function useVoet(erboven?: ReactNode) {
  const k = useTone()
  const { claudeButton, claudeSheet } = useClaudeControl()
  const voet = (
    <View style={{ alignItems: 'center', paddingTop: 20 }}>
      {erboven}
      <Pressable accessibilityRole="button" accessibilityLabel="Je Spotify, openen of ontkoppelen" onPress={() => toon('spotify')} style={({ pressed }) => [styles.regel, { gap: 9, minHeight: 48, paddingHorizontal: 12 }, pressed && { opacity: 0.6 }]}>
        <Icon name="spotify" />
        <Txt size={15} color={k.soft}>
          Uit je Spotify
        </Txt>
      </Pressable>
      {claudeButton}
    </View>
  )
  return { voet, claudeSheet }
}
