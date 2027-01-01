import { Pill, Round } from '@mini/shared/ui/Buttons'
import type { IconName } from '@mini/shared/ui/icons'

/** Op elk scherm gelijk, alleen links wisselt. */
export function Bar({ label, icon, onPress, onAdd }: { label: string; icon: IconName; onPress: () => void; onAdd: () => void }) {
  return (
    <>
      <Round label={label} icon={icon} onPress={onPress} />
      <Pill label="Post toevoegen" icon="plus" onPress={onAdd} />
    </>
  )
}
