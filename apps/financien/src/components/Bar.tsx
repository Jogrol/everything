import { openApp } from '@mini/shared/lib/apps'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import type { IconName } from '@mini/shared/ui/icons'
import { color } from '@mini/shared/ui/theme'

/** Op elk scherm gelijk, alleen links wisselt. */
export function Bar({ label, icon, onPress, onAdd }: { label: string; icon: IconName; onPress: () => void; onAdd: () => void }) {
  return (
    <>
      <Round label={label} icon={icon} onPress={onPress} />
      <Pill label="Post toevoegen" icon="plus" onPress={onAdd} />
      <Round label="Open Boodschappen" icon="lijst" ink={color.boodschappenInkt} onPress={() => openApp('boodschappen')} />
    </>
  )
}
