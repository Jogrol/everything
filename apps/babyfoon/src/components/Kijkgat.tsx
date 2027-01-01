import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Txt } from '@mini/shared/ui/Text'
import { color, radius } from '@mini/shared/ui/theme'
import { StyleSheet, View } from 'react-native'
import type { Kleuren } from '../kleuren'
import { lamp, type OuderStand } from '../lijn/ouder'
import { Beeld } from '../lijn/rtc'

const LAMP = '#F2B27C'
const LAMP_INKT = '#2A1811'
/** Onder dit licht ziet een telefooncamera vrijwel niets. */
const DONKER = 3

export function Kijkgat({ s, kop, sub, lampKan, k }: { s: OuderStand; kop: string; sub: string; lampKan: boolean; k: Kleuren }) {
  const teDonker = lampKan && !s.lamp && s.beeldLoopt && s.lux !== null && s.lux < DONKER
  const tekst = !s.camera ? 'De camera doet het niet. Zet de babyfoon bij de baby uit en weer aan, en geef toegang tot de camera.' : !s.beeldLoopt || !s.beeld ? 'Beeld komt eraan' : teDonker ? 'Het is te donker om iets te zien' : ''
  return (
    <View style={{ flex: 1, minHeight: 280, borderRadius: radius.card, overflow: 'hidden', backgroundColor: '#0B0809', borderWidth: s.geluid ? 5 : 0, borderColor: k.accent }}>
      {s.beeldLoopt && s.beeld && <Beeld stroom={s.beeld} />}
      {!!tekst && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 30, backgroundColor: '#0B080999' }]}>
          <Txt size={19} weight={500} color={color.white} style={{ textAlign: 'center' }}>
            {tekst}
          </Txt>
          {teDonker && (
            <Pill wide label="Zet het lampje aan" icon="lamp" fill={LAMP} ink={LAMP_INKT} onPress={() => lamp(true)} />
          )}
        </View>
      )}
      <View style={{ position: 'absolute', left: 14, top: 14, paddingVertical: 8, paddingHorizontal: 15, borderRadius: 20, backgroundColor: !s.mic ? color.danger : s.geluid ? k.accent : '#120D10B8', flexDirection: 'row', gap: 5 }}>
        <Txt size={15} weight={550} color={color.white}>
          {kop.replace('\n', ' ')}
        </Txt>
        <Txt size={15} color={color.white}>
          {sub}
        </Txt>
      </View>
      {lampKan && s.beeldLoopt && !teDonker && (
        <Round label={s.lamp ? 'Lampje uit' : 'Lampje aan'} icon="lamp" size={22} box={50} ink={s.lamp ? LAMP_INKT : color.white} fill={s.lamp ? LAMP : '#120D10B8'} style={{ position: 'absolute', right: 14, bottom: 14 }} onPress={() => lamp(!s.lamp)} />
      )}
    </View>
  )
}
