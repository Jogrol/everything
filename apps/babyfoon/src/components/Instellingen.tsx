import { useStore } from '@mini/shared/lib/store'
import { Pill, Segment } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { View } from 'react-native'
import { licht } from '../kleuren'
import { keuzes, kies, type Camera, type Horen } from '../lijn/keuzes'
import type { Vanaf } from '../lijn/geluid'

const HOREN: [Horen, string, string][] = [['altijd', 'Altijd', 'Je hoort de kamer de hele tijd.'], ['bij', 'Bij geluid', 'Stil zolang het rustig is.'], ['uit', 'Alleen trillen', 'Je telefoon trilt en geeft een melding.']]
const VANAF: [Vanaf, string, string][] = [['zacht', 'Zacht', 'Al bij draaien en brabbelen.'], ['normaal', 'Normaal', 'Bij jengelen en huilen.'], ['hard', 'Hard', 'Alleen bij hard huilen.']]
const CAMERA: [Camera, string, string][] = [['uit', 'Uit', 'Alleen geluid.'], ['voor', 'Voorkant', 'Het scherm kan dan als lampje dienen.'], ['achter', 'Achterkant', 'Vaak scherper, maar zonder lampje.']]

function Keuze<T extends string>({ label, opties, nu, onKies }: { label: string; opties: [T, string, string][]; nu: T; onKies: (v: T) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt size={15} weight={550} color={licht.grijs}>
        {label}
      </Txt>
      <Segment tall options={opties.map(([id, naam]) => [id, naam] as const)} value={nu} onChange={onKies} />
      <Txt size={15} color={licht.grijs}>
        {opties.find(([id]) => id === nu)?.[2]}
      </Txt>
    </View>
  )
}

export function Instellingen({ open, onClose }: { open: boolean; onClose: () => void }) {
  const k = useStore(keuzes)
  const sluit = () => {
    if (!keuzes.get().kamer.trim()) kies({ kamer: 'Kinderkamer' })
    onClose()
  }
  return (
    <Sheet open={open} onClose={sluit} title="Instellingen" footer={<Pill label="Klaar" onPress={sluit} />}>
      <Keuze label="Geluid op deze telefoon" opties={HOREN} nu={k.horen} onKies={(horen) => kies({ horen })} />
      <Keuze label="Waarschuw vanaf" opties={VANAF} nu={k.vanaf} onKies={(vanaf) => kies({ vanaf })} />
      <Keuze label="Camera bij de baby" opties={CAMERA} nu={k.camera} onKies={(camera) => kies({ camera })} />
      <Field label="Naam van de kamer" value={k.kamer} onChangeText={(kamer) => kies({ kamer })} maxLength={30} style={{ color: color.ink }} />
    </Sheet>
  )
}
