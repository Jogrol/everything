import { useStore } from '@mini/shared/lib/store'
import { Icon } from '@mini/shared/ui/Icon'
import { Title, Txt } from '@mini/shared/ui/Text'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { babyStand } from '../lijn/baby'
import { uitslag } from '../lijn/geluid'
import { Accu } from './Accu'

const VASTHOUDEN = 1200
const nacht = { grond: '#0B080A', vlek: '#1D141A', icon: '#8F6A86', kop: '#B9ADB5', tekst: '#A0939C', knop: '#1D171B', vul: '#4A2F45' }
const lampje = { grond: '#D9804A', vlek: '#D9804A', icon: '#2A1409', kop: '#2A1409', tekst: '#2A1409', knop: '#C56C38', vul: '#E9A06F' }

/** Bijna zwart zodat de kamer donker blijft, of juist een warm lampje als de ouder wil kijken. */
export function BabyScherm({ kamer, onStop }: { kamer: string; onStop: () => void }) {
  const s = useStore(babyStand)
  const { top, bottom } = useSafeAreaInsets()
  const k = s.lamp ? lampje : nacht
  const adem = useSharedValue(0)
  const vol = useSharedValue(0)
  useEffect(() => adem.set(withTiming(uitslag(s.niveau), { duration: 400 })), [adem, s.niveau])
  const vlek = useAnimatedStyle(() => ({ transform: [{ scale: 1 + adem.get() * 0.35 }] }))
  const vulling = useAnimatedStyle(() => ({ width: `${vol.get() * 100}%` }))
  const accuLaag = s.accu < 20 && !s.laadt

  return (
    <View style={{ flex: 1, backgroundColor: k.grond, paddingTop: top + 18, paddingBottom: bottom + 24, paddingHorizontal: 24 }}>
      <StatusBar style="light" hidden={!s.lamp} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt size={16} color={k.tekst}>
          {kamer}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt size={16} color={accuLaag && !s.lamp ? '#E58B77' : k.tekst}>
            {s.laadt ? 'Aan de lader' : `${s.accu}%`}
          </Txt>
          <Accu vol={s.accu} kleur={accuLaag && !s.lamp ? '#E58B77' : k.tekst} />
        </View>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 190, height: 190, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 95, backgroundColor: k.vlek }, vlek]} />
          <Icon name={s.kijkt ? 'oog' : 'baby'} size={s.kijkt ? 92 : 74} stroke={1.1} color={k.icon} />
        </View>
      </View>
      <Title color={k.kop} style={{ textAlign: 'center' }}>
        {s.kijkt ? 'Je kijkt mee' : 'Ik luister mee'}
      </Title>
      <Txt size={16} color={k.tekst} style={{ textAlign: 'center', marginTop: 12, marginBottom: 30, minHeight: 64 }}>
        {s.lamp
          ? 'Dit scherm is nu het nachtlampje. Sluit je het beeld, dan wordt het weer donker.'
          : s.luisteraars
            ? `Leg deze telefoon op een meter of twee van het bed${s.laadt ? '' : ', aan de lader'}. Het scherm gaat zo uit.`
            : 'Er luistert nog niemand. Open Babyfoon op je eigen telefoon en kies "Bij mij".'}
      </Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Stop de babyfoon"
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={onStop}
        onPressIn={() => vol.set(withTiming(1, { duration: VASTHOUDEN }, (klaar) => klaar && scheduleOnRN(onStop)))}
        onPressOut={() => {
          cancelAnimation(vol)
          vol.set(withTiming(0, { duration: 150 }))
        }}
        style={{ height: 60, borderRadius: 30, overflow: 'hidden', backgroundColor: k.knop, alignItems: 'center', justifyContent: 'center' }}
      >
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: k.vul }, vulling]} />
        <Txt weight={550} color={k.kop}>
          Houd vast om te stoppen
        </Txt>
      </Pressable>
    </View>
  )
}
