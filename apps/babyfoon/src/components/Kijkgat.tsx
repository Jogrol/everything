import { Icon } from '@mini/shared/ui/Icon'
import { Txt } from '@mini/shared/ui/Text'
import { Pressable, StyleSheet, View } from 'react-native'
import type { Kleuren } from '../kleuren'
import { lamp, type OuderStand } from '../lijn/ouder'
import { Beeld } from '../lijn/rtc'
import { RondeKnop } from './Knop'

const LAMP = '#F2B27C'
const LAMP_INKT = '#2A1811'
/** Onder dit licht ziet een telefooncamera vrijwel niets. */
const DONKER = 3

export function Kijkgat({ s, kop, sub, lampKan, k }: { s: OuderStand; kop: string; sub: string; lampKan: boolean; k: Kleuren }) {
  const teDonker = lampKan && !s.lamp && s.beeldLoopt && s.lux !== null && s.lux < DONKER
  const tekst = !s.camera ? 'De camera doet het niet. Zet de babyfoon bij de baby uit en weer aan, en geef toegang tot de camera.' : !s.beeldLoopt || !s.beeld ? 'Beeld komt eraan' : teDonker ? 'Het is te donker om iets te zien' : ''
  return (
    <View style={{ flex: 1, minHeight: 280, borderRadius: 32, overflow: 'hidden', backgroundColor: '#0B0809', borderWidth: s.geluid ? 5 : 0, borderColor: k.accent }}>
      {s.beeldLoopt && s.beeld && <Beeld stroom={s.beeld} />}
      {!!tekst && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 30, backgroundColor: '#0B080999' }]}>
          <Txt size={19} weight={500} color="#FFFFFF" style={{ textAlign: 'center' }}>
            {tekst}
          </Txt>
          {teDonker && (
            <Pressable accessibilityRole="button" onPress={() => lamp(true)} style={({ pressed }) => [{ height: 52, paddingHorizontal: 22, borderRadius: 26, backgroundColor: LAMP, flexDirection: 'row', alignItems: 'center', gap: 9 }, pressed && { opacity: 0.8 }]}>
              <Icon name="lamp" size={21} color={LAMP_INKT} />
              <Txt size={16} weight={550} color={LAMP_INKT}>
                Zet het lampje aan
              </Txt>
            </Pressable>
          )}
        </View>
      )}
      <View style={{ position: 'absolute', left: 14, top: 14, paddingVertical: 8, paddingHorizontal: 15, borderRadius: 20, backgroundColor: s.geluid ? k.accent : '#120D10B8', flexDirection: 'row', gap: 5 }}>
        <Txt size={15} weight={550} color="#FFFFFF">
          {kop}
        </Txt>
        <Txt size={15} color="#FFFFFF">
          {sub}
        </Txt>
      </View>
      {lampKan && s.beeldLoopt && !teDonker && (
        <RondeKnop label={s.lamp ? 'Lampje uit' : 'Lampje aan'} icon="lamp" maat={50} inkt={s.lamp ? LAMP_INKT : '#FFFFFF'} vlak={s.lamp ? LAMP : '#120D10B8'} style={{ position: 'absolute', right: 14, bottom: 14 }} onPress={() => lamp(!s.lamp)} />
      )}
    </View>
  )
}
