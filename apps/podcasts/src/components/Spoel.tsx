import { color } from '@mini/shared/ui/theme'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import type { Hoofdstuk } from '../model'
import { klok } from '../model'
import { Balk } from './Basis'

/** De voortgang waar je met je vinger over schuift. Pas bij loslaten springt het geluid. */
export function Spoel({ plek, duur, hoofdstukken, sleep, zetSleep, naar }: { plek: number; duur: number; hoofdstukken: Hoofdstuk[]; sleep: number | null; zetSleep: (s: number | null) => void; naar: (s: number) => void }) {
  const [breed, zetBreed] = useState(1)
  const van = useRef(0)
  const op = (x: number) => Math.max(0, Math.min(duur - 1, (x / breed) * duur))
  const gebaar = Gesture.Pan()
    .runOnJS(true)
    .enabled(duur > 0)
    .minDistance(0)
    .onBegin((e) => {
      van.current = plek
      zetSleep(op(e.x))
    })
    .onUpdate((e) => zetSleep(op(e.x)))
    .onEnd((e) => naar(op(e.x)))
    .onFinalize(() => zetSleep(null))
  return (
    <GestureDetector gesture={gebaar}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Plek in de aflevering"
        accessibilityValue={{ text: `${klok(plek)} van ${klok(duur)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => naar(plek + (e.nativeEvent.actionName === 'increment' ? 30 : -15))}
        onLayout={(e) => zetBreed(Math.max(1, e.nativeEvent.layout.width))}
        style={{ height: 48, justifyContent: 'center' }}
      >
        <Balk plek={sleep ?? plek} duur={duur} hoofdstukken={hoofdstukken} hoog={sleep === null ? 6 : 12} kleur={color.white} />
      </View>
    </GestureDetector>
  )
}
