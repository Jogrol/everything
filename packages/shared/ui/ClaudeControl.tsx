import { setClaudeAllowed, useClaudeAllowed, useClaudeLinked } from '../agent/line'
import { Group, Switch } from './Buttons'
import { useClaudeNote } from './ClaudeSheet'

/** De schakelaar staat er alleen als Claude deze app kan bedienen. */
export function ControlSwitch() {
  const on = useClaudeAllowed()
  if (!useClaudeLinked()) return null
  return <Switch label="Deze app bedienen" sub="Claude doet wat je vraagt terwijl je kijkt. Het ziet je scherm niet, alleen het antwoord van de app." icon="oog" on={on} onPress={() => setClaudeAllowed(!on)} />
}

/** Claude in een app zonder gegevens uit Thuis. Apps met gegevens uit Thuis gebruiken `useClaudeSheet`. */
export function useClaudeControl() {
  const linked = useClaudeLinked()
  return useClaudeNote(
    linked ? 'Vraag Claude iets en deze app doet het. Met de knop op de melding draai je het terug.' : 'Claude kan deze app bedienen zodra de app aan je account is gekoppeld.',
    linked && (
      <Group>
        <ControlSwitch />
      </Group>
    ),
  )
}
