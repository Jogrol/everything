import { setViewingAllowed, useViewingAllowed } from '../lib/viewing'
import { ControlSwitch } from './ClaudeControl'
import { Group, Switch } from './Buttons'
import { useClaudeNote } from './ClaudeSheet'

/** Claude in een app met gegevens uit Thuis, met de keuze of Claude mag weten wat open staat. */
export function useClaudeSheet() {
  const on = useViewingAllowed()
  return useClaudeNote(
    'Claude kan je gegevens lezen en wijzigen als je Thuis in de Claude-app hebt gekoppeld. Hier kies je of Claude ook mag weten wat je open hebt.',
    <Group>
      <Switch
        label="Weten wat open staat"
        sub="Zodat “zet dit op de lijst” werkt. Claude krijgt alleen wat je het laatst open had, geen beeld van je scherm."
        icon="oog"
        on={on}
        onPress={() => setViewingAllowed(!on)}
      />
      <ControlSwitch />
    </Group>,
  )
}
