import { useStore } from '@mini/shared/lib/store'
import { Pill, Segment } from '@mini/shared/ui/Buttons'
import { Field, Labeled } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { keuzes, kies, type Camera, type Horen } from '../lijn/keuzes'
import type { Vanaf } from '../lijn/geluid'

const HOREN: [Horen, string, string][] = [['altijd', 'Altijd', 'Je hoort de kamer de hele tijd.'], ['bij', 'Bij geluid', 'Stil zolang het rustig is.'], ['uit', 'Alleen trillen', 'Je telefoon trilt en geeft een melding.']]
const VANAF: [Vanaf, string, string][] = [['zacht', 'Zacht', 'Al bij draaien en brabbelen.'], ['normaal', 'Normaal', 'Bij jengelen en huilen.'], ['hard', 'Hard', 'Alleen bij hard huilen.']]
const CAMERA: [Camera, string, string][] = [['uit', 'Uit', 'Alleen geluid.'], ['voor', 'Voorkant', 'Het scherm kan dan als lampje dienen.'], ['achter', 'Achterkant', 'Vaak scherper, maar zonder lampje.']]

function Keuze<T extends string>({ label, opties, nu, onKies }: { label: string; opties: [T, string, string][]; nu: T; onKies: (v: T) => void }) {
  return (
    <Labeled label={label} hint={opties.find(([id]) => id === nu)?.[2]}>
      <Segment tall options={opties.map(([id, naam]) => [id, naam] as const)} value={nu} onChange={onKies} />
    </Labeled>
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
      <Field label="Naam van de kamer" value={k.kamer} onChangeText={(kamer) => kies({ kamer })} maxLength={30} />
    </Sheet>
  )
}
