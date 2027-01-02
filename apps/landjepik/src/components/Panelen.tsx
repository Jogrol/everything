import { useStore } from '@mini/shared/lib/store'
import { toastUndo } from '@mini/shared/lib/toast'
import { Group, Option, Pill, Segment, StepperRow, Switch } from '@mini/shared/ui/Buttons'
import { SectionHead } from '@mini/shared/ui/Cards'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { type Spel, type Tempo } from '../spel/regels'
import { instellingen, speel, stand, stop, verder, wijzig, wis } from '../spel/spel'

const Uitleg = ({ children }: { children: ReactNode }) => (
  <Txt color={color.soft} style={{ lineHeight: 24 }}>
    {children}
  </Txt>
)

export function Pauze() {
  const { fase } = useStore(stand)
  return (
    <Sheet
      open={fase === 'pauze'}
      onClose={verder}
      title="Pauze"
      footer={
        <>
          <Pill pale label="Opnieuw" onPress={() => speel()} />
          <Pill pale label="Stoppen" onPress={stop} />
        </>
      }
    >
      <Uitleg>Je veld blijft staan zoals het is.</Uitleg>
      <Pill wide label="Verder spelen" onPress={verder} />
    </Sheet>
  )
}

const duur = (s: number) => (s < 60 ? `${s} seconden` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
function straks(level: number) {
  if (level === 2) return 'Hierna komt er een bal bij, en er loopt er een over het land.'
  return level < 7 ? 'Hierna komt er een bal bij.' : 'Hierna gaat het sneller.'
}
const tekst = (s: Spel) =>
  s.klaar ? `${Math.floor(s.deel)}% is van jou, in ${duur(Math.round(s.tijd))}. ${straks(s.level)}` : `Je had ${Math.floor(s.deel)}%. Kleine stukken aan de kant zijn veiliger dan één lange lijn.`

export function Einde() {
  const { fase, spel } = useStore(stand)
  return (
    <Sheet
      open={fase === 'gehaald' || fase === 'af'}
      onClose={stop}
      title={spel.klaar ? `Level ${spel.level} gehaald` : 'Je levens zijn op'}
      footer={
        <>
          <Pill pale label="Stoppen" onPress={stop} />
          <Pill label={spel.klaar ? 'Volgende level' : 'Nog een keer'} onPress={() => speel()} />
        </>
      }
    >
      <Uitleg>{tekst(spel)}</Uitleg>
    </Sheet>
  )
}

const TEMPOS = [
  ['rustig', 'Rustig'],
  ['gewoon', 'Gewoon'],
  ['snel', 'Snel'],
] as const satisfies readonly (readonly [Tempo, string])[]

export function Instellingen({ open, sluit, claude }: { open: boolean; sluit: () => void; claude: ReactNode }) {
  const { level, verst, tempo, tril } = useStore(instellingen)
  return (
    <Sheet open={open} onClose={sluit} title="Instellingen" footer={<Pill label="Klaar" onPress={sluit} />}>
      <StepperRow label="Level" value={level} less={level > 1} more={level < verst} onStep={(d) => wijzig({ level: level + d })} />
      <View>
        <SectionHead title="Tempo" />
        <Segment tall options={TEMPOS} value={tempo} onChange={(t) => wijzig({ tempo: t })} />
      </View>
      <Group>
        <Switch label="Trillen" sub="Een tik in je hand bij elk stuk land" on={tril} onPress={() => wijzig({ tril: !tril })} />
        {verst > 1 && (
          <Option
            label="Begin weer bij level 1"
            onPress={() => {
              sluit()
              toastUndo('Je begint weer bij level 1', wis())
            }}
          />
        )}
      </Group>
      {claude}
    </Sheet>
  )
}

