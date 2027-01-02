import { Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Arrive } from '@mini/shared/ui/Opening'
import { Title, Txt } from '@mini/shared/ui/Text'
import { day } from '@mini/shared/ui/tone'
import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import type { Tafel } from '../muziek/kanten'
import { volgende, vorige, wissel, zetVolume, type Speler } from '../spotify/speler'
import type { Nummer } from '../spotify/vormen'
import { naarSpotify } from './Basis'
import { SchuifStaand } from './Schuif'

/** De witte kast, onder de plaat. Blijft ook 's nachts wit: het is een ding, geen scherm. */
export function Kast({ t }: { t: Tafel }) {
  const s = t.r / 184
  return (
    <Arrive rise={0} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={['#FBFCFB', '#E8EBE9', '#D5DAD7']} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[eigen.kuil, { left: t.mx - 198 * s, top: t.my - 198 * s, width: 396 * s, height: 396 * s, borderRadius: 198 * s }]} />
      <View style={[eigen.voet, { left: t.px - 40, top: t.py - 40 }]} />
    </Arrive>
  )
}

interface Props {
  s: Speler
  /** Het nummer onder de naald, en het nummer dat echt speelt. */
  n: Nummer
  nu: Nummer
  t: Tafel
  breed: number
  rechts: number
  gekanteld: boolean
  tijd: ReactNode
  sluit: () => void
}

/** Alles rechts van de arm. De maten komen uit het ontwerp van 880 bij 400. */
export function Knoppen({ s, n, nu, t, breed, rechts, gekanteld, tijd, sluit }: Props) {
  const m = t.r / 184
  const x = (v: number) => t.px + (v - 456) * m
  const y = (v: number) => t.my + (v - 200) * m
  const volume = s.apparaat?.volume ?? null
  // Op een smal scherm schuift het volume naar binnen
  const schuif = Math.min(x(824), breed - rechts - 34)
  const eind = volume === null ? breed - Math.max(20, rechts) : schuif - 28
  return (
    <Arrive n={1} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Open in Spotify"
        onPress={() => naarSpotify(nu.uri)}
        style={({ pressed }) => [{ position: 'absolute', left: x(634), top: y(138) - 46, height: 48, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'flex-end', gap: 7 }, pressed && { opacity: 0.6 }]}
      >
        <Icon name="spotify" size={20} color={day.soft} />
        <Txt size={15} color={day.soft}>
          Spotify
        </Txt>
      </Pressable>
      <View pointerEvents="none" style={{ position: 'absolute', left: x(520), width: eind - x(520), top: y(148), height: y(272) - y(148), justifyContent: 'flex-end' }}>
        <Title size={36 * m} numberOfLines={2} style={{ lineHeight: 38 * m }}>
          {n.titel}
        </Title>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 14, marginTop: 6 * m }}>
          <Txt size={18} numberOfLines={1} color={day.soft} style={{ flexShrink: 1 }}>
            {n.artiest}
          </Txt>
          {tijd}
        </View>
      </View>
      <Round icon={s.speelt ? 'pauze' : 'speel'} label={s.speelt ? 'Pauze' : 'Speel'} box={80 * m} size={36 * m} fill="#F7F8F8" ink={day.ink} style={[eigen.knop, { position: 'absolute', left: x(520), top: y(292) }]} onPress={() => void wissel()} />
      <View pointerEvents="none" style={[eigen.lamp, { left: x(606), top: y(294) }, s.speelt && eigen.aan]} />
      <Round icon="vorige" label="Vorig nummer" box={54 * m} size={27 * m} fill="#F7F8F8" ink={day.ink} style={[eigen.knop, { position: 'absolute', left: x(624), top: y(305) }]} onPress={() => void vorige()} />
      <Round icon="volgende" label="Volgend nummer" box={54 * m} size={27 * m} fill="#F7F8F8" ink={day.ink} style={[eigen.knop, { position: 'absolute', left: x(692), top: y(305) }]} onPress={() => void volgende()} />
      {volume !== null && (
        <View style={{ position: 'absolute', left: schuif - 30, top: y(118) }}>
          <SchuifStaand waarde={volume} zet={(v) => void zetVolume(v)} hoog={196 * m} gekanteld={gekanteld} />
        </View>
      )}
      <Round icon="kruis" label={gekanteld ? 'Zet rechtop' : 'Terug'} box={48} size={22} stroke={1.8} ink={day.soft} style={{ position: 'absolute', right: Math.max(10, breed - x(848), rechts), top: y(12) }} onPress={sluit} />
    </Arrive>
  )
}

const eigen = StyleSheet.create({
  kuil: { position: 'absolute', backgroundColor: '#C9CECC', boxShadow: 'inset 0 3px 7px #17191B40, 0 1px 0 #FFFFFF' },
  voet: { position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: '#DDE1DF', boxShadow: '0 0 0 0.5px #17191B33, 0 5px 10px -4px #17191B73, inset 2px 2px 4px #FFFFFF' },
  knop: { boxShadow: '0 0 0 0.5px #17191B26, 0 9px 14px -6px #17191B73, inset 0 1px 1px #FFFFFF, inset 0 -5px 10px #17191B14' },
  lamp: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: '#9AA09E' },
  aan: { backgroundColor: '#FF6A3D', boxShadow: '0 0 9px 2px #FF6A3DA0' },
})
