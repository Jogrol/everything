import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { setViewingAllowed, useViewingAllowed } from '../lib/viewing'
import { Group, Pill, Quiet } from './Buttons'
import { Icon } from './Icon'
import { Sheet } from './Sheet'
import { Txt } from './Text'
import { color } from './theme'

/** De regel onderaan een lijst; het paneel erbij is `ClaudeSheet`. */
export function useClaudeSheet() {
  const [open, setOpen] = useState(false)
  return {
    claudeButton: <Quiet label="Claude in deze app" ink={color.faint} onPress={() => setOpen(true)} style={{ alignSelf: 'center' }} />,
    claudeSheet: <ClaudeSheet open={open} onClose={() => setOpen(false)} />,
  }
}

function ClaudeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const on = useViewingAllowed()
  return (
    <Sheet open={open} onClose={onClose} title="Claude in deze app" footer={<Pill label="Klaar" onPress={onClose} />}>
      <Txt color={color.soft} style={{ lineHeight: 24 }}>
        Claude kan je gegevens lezen en wijzigen als je Thuis in de Claude-app hebt gekoppeld. Hier kies je of Claude ook mag weten wat je open hebt.
      </Txt>
      <Group>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Weten wat open staat" onPress={() => setViewingAllowed(!on)} style={styles.row}>
          <Icon name="oog" size={24} />
          <View style={{ flex: 1 }}>
            <Txt weight={550}>Weten wat open staat</Txt>
            <Txt size={15} color={color.faint} style={{ marginTop: 2 }}>
              Zodat “zet dit op de lijst” werkt. Claude krijgt alleen wat je het laatst open had, geen beeld van je scherm.
            </Txt>
          </View>
          <View style={[styles.track, { backgroundColor: on ? color.ink : '#C9CFCC' }]}>
            <View style={[styles.knob, { left: on ? 23 : 3 }]} />
          </View>
        </Pressable>
      </Group>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 88, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  track: { width: 52, height: 32, borderRadius: 16 },
  knob: { position: 'absolute', top: 3, width: 26, height: 26, borderRadius: 13, backgroundColor: color.white, boxShadow: '0 1px 4px #17191B40' },
})
