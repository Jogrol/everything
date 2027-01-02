import { useStore } from '@mini/shared/lib/store'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, shadow } from '@mini/shared/ui/theme'
import { useKeepAwake } from 'expo-keep-awake'
import { useEffect, useState } from 'react'
import { AppState, BackHandler, Platform, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { Bord, Meter } from '../components/Bord'
import { Einde, Instellingen, Pauze } from '../components/Panelen'
import { DOEL } from '../spel/regels'
import { instellingen, pauzeer, speel, stand, stuur, tel } from '../spel/spel'

/** Zo ver moet je vegen voor een bocht. */
const VEEG = 16

export default function Start() {
  const insets = useSafeAreaInsets()
  const { spel, fase, hervat } = useStore(stand)
  const { level, verst } = useStore(instellingen)
  useStore(tel)
  const [vak, setVak] = useState({ breed: 0, hoog: 0 })
  const [open, setOpen] = useState(false)
  const { claudeButton, claudeSheet } = useClaudeControl()
  const thuis = fase === 'thuis'
  const loopt = fase === 'wacht' || fase === 'speelt'

  useEffect(() => {
    if (!loopt) return
    // De terugknop, of een veeg vanaf de rand van het scherm, zet het spel stil in plaats van de app te sluiten
    const terug = BackHandler.addEventListener('hardwareBackPress', () => {
      pauzeer()
      return true
    })
    const weg = AppState.addEventListener('change', (s) => s !== 'active' && pauzeer())
    return () => {
      terug.remove()
      weg.remove()
    }
  }, [loopt])
  useEffect(() => {
    if (Platform.OS !== 'web') return
    const richting: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    const toets = (e: KeyboardEvent) => !e.repeat && richting[e.key] && stuur(...richting[e.key]!)
    addEventListener('keydown', toets)
    return () => removeEventListener('keydown', toets)
  }, [])

  // Blijf je vegen, dan telt elke bocht onderweg
  const van = useSharedValue({ x: 0, y: 0 })
  const veeg = Gesture.Pan()
    .enabled(loopt)
    .minDistance(0)
    .onBegin((e) => van.set({ x: e.x, y: e.y }))
    .onUpdate((e) => {
      const dx = e.x - van.get().x
      const dy = e.y - van.get().y
      if (Math.max(Math.abs(dx), Math.abs(dy)) < VEEG) return
      van.set({ x: e.x, y: e.y })
      if (Math.abs(dx) > Math.abs(dy)) scheduleOnRN(stuur, Math.sign(dx), 0)
      else scheduleOnRN(stuur, 0, Math.sign(dy))
    })

  return (
    <Screen
      ground={color.landjepikGrond}
      bar={
        thuis && (
          <>
            <Round label="Instellingen" icon="schuif" onPress={() => setOpen(true)} />
            <Pill label="Spelen" onPress={() => speel()} />
          </>
        )
      }
      sheets={
        <>
          <Pauze />
          <Einde />
          <Instellingen open={open && thuis} sluit={() => setOpen(false)} claude={claudeButton} />
          {claudeSheet}
        </>
      }
    >
      {loopt && <Wakker />}
      <GestureDetector gesture={veeg}>
        <View collapsable={false} style={{ flex: 1, paddingTop: insets.top + 10, paddingHorizontal: EDGE, paddingBottom: aboveBar(insets.bottom) }}>
          <View style={styles.kop}>
            <Title size={44} style={{ flex: 1, fontVariant: ['tabular-nums'] }}>
              {thuis ? `Level ${level}` : `${Math.floor(spel.deel)}%`}
            </Title>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              {!thuis && <Levens over={spel.levens} />}
              <Txt size={15} color={color.soft}>
                {!thuis ? `Level ${spel.level}` : verst > 1 ? `Verst: level ${verst}` : `Verover ${DOEL}%`}
              </Txt>
            </View>
            {!thuis && <Round label="Pauze" icon="pauze" box={52} fill={color.white} style={{ boxShadow: shadow.card }} onPress={pauzeer} />}
          </View>
          <Meter deel={thuis ? 0 : spel.deel} doel={DOEL} />
          <View style={styles.vak} onLayout={(e) => setVak({ breed: e.nativeEvent.layout.width, hoog: e.nativeEvent.layout.height })}>
            <Bord {...vak} />
            {fase === 'wacht' && (
              <View pointerEvents="none" style={styles.hint}>
                <View style={styles.hintVlak}>
                  <Txt size={16} weight={550}>
                    {hervat ? 'Veeg om verder te gaan' : 'Veeg om te beginnen'}
                  </Txt>
                </View>
              </View>
            )}
          </View>
        </View>
      </GestureDetector>
      {!thuis && (
        <Txt size={15} color={color.soft} style={[styles.tip, { bottom: insets.bottom + 44 }]}>
          Veeg ergens op het scherm om te sturen
        </Txt>
      )}
    </Screen>
  )
}

/** Houdt het scherm aan zolang je speelt. */
function Wakker() {
  useKeepAwake()
  return null
}

function Levens({ over }: { over: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 5 }} accessible accessibilityLabel={`${over} levens over`}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.leven, i < over ? { backgroundColor: color.ink } : { borderWidth: 1.5, borderColor: color.off }]} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  kop: { height: 66, flexDirection: 'row', alignItems: 'center', gap: 12 },
  vak: { flex: 1, marginTop: 14, alignItems: 'center' },
  leven: { width: 12, height: 12, borderRadius: 6 },
  hint: { position: 'absolute', left: 0, right: 0, bottom: '22%', alignItems: 'center' },
  hintVlak: { backgroundColor: color.white, borderRadius: 22, paddingVertical: 11, paddingHorizontal: 18, boxShadow: shadow.card },
  tip: { position: 'absolute', left: EDGE, right: EDGE, textAlign: 'center', pointerEvents: 'none' },
})
