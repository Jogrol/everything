import { useStore } from '@mini/shared/lib/store'
import { toastUndo } from '@mini/shared/lib/toast'
import { Round } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, radius } from '@mini/shared/ui/theme'
import { router } from 'expo-router'
import { View } from 'react-native'
import { MAT } from '../components/Basis'
import { Lijstscherm } from '../components/Lijstscherm'
import { vind } from '../kast'
import { klok } from '../model'
import { verschil, zinnen, type Zin } from '../opslag'
import { speel } from '../speler'
import { useTinten } from '../tinten'
import { zinWeg } from '../zinnen'

export default function Zinnen() {
  const lijst = useStore(zinnen)
  return (
    <Lijstscherm titel="Bewaarde zinnen">
      {!lijst.length && <EmptyCard title="Nog niets bewaard" text="Hoor je iets moois? Tik op het lintje in de speler." />}
      <View style={{ gap: 12 }}>
        {lijst.map((z) => (
          <Kaart key={z.id} z={z} />
        ))}
      </View>
    </Lijstscherm>
  )
}

function Kaart({ z }: { z: Zin }) {
  const v = vind(z.a)
  const { diep } = useTinten(v?.p)
  const plek = z.s + (useStore(verschil)[z.a] ?? 0)
  return (
    <View style={{ borderRadius: radius.card, backgroundColor: diep, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 14 }}>
      <Title size={27} color={color.white} accessibilityRole="text" selectable style={{ lineHeight: 31 }}>
        {z.z}
      </Title>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 18 }}>
        <View style={{ flex: 1 }}>
          <Txt size={15} weight={550} color={color.white} numberOfLines={1}>
            {v?.p.naam ?? 'Podcast'}
          </Txt>
          <Txt size={15} color={MAT} numberOfLines={1}>
            {[z.wie, `op ${klok(plek)}`].filter(Boolean).join(', ')}
          </Txt>
        </View>
        <Round label="Verwijder deze zin" icon="kruis" size={20} box={48} ink={color.white} onPress={() => toastUndo('Zin weggehaald', zinWeg(z.id))} />
        <Round
          label="Speel vanaf deze zin"
          icon="speel"
          size={20}
          box={48}
          fill={color.white}
          ink={diep}
          onPress={() => {
            void speel(z.a, Math.max(0, plek - 1))
            router.navigate('/speler')
          }}
        />
      </View>
    </View>
  )
}
