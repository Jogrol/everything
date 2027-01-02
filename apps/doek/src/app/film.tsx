import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Txt } from '@mini/shared/ui/Text'
import { night, ToneContext } from '@mini/shared/ui/tone'
import { router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { Linking, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Speler } from '../components/Speler'

/** Naast de film blijft ruimte voor de sluitknop: op de speler mag niets liggen. */
const RAND = 64

const sluit = () => (router.canGoBack() ? router.back() : router.replace('/'))

/** De hele trailer, liggend. Is hij uit, dan ben je terug bij de kaart. */
export default function Film() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { width, height } = useWindowDimensions()
  const { left, right } = useSafeAreaInsets()
  const ligt = width > height
  const [klaar, setKlaar] = useState(ligt)
  if (ligt && !klaar) setKlaar(true)
  const [fout, setFout] = useState(false)
  const mislukt = useCallback(() => setFout(true), [])
  useEffect(() => {
    if (!id) return sluit()
    // Draait het scherm niet mee, dan speelt de trailer gewoon staand
    const klok = setTimeout(() => setKlaar(true), 1500)
    return () => clearTimeout(klok)
  }, [id])
  const kant = Math.max(RAND, left, right)
  const breed = Math.min(width - 2 * kant, (height * 16) / 9)
  return (
    <ToneContext value={night}>
      <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
        <StatusBar hidden />
        {fout ? (
          <View style={{ alignItems: 'center', gap: 18 }}>
            <Txt>Deze trailer speelt nu niet. Heb je internet?</Txt>
            <View style={{ flexDirection: 'row', width: 240 }}>
              <Pill label="Open op YouTube" onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${id}`)} />
            </View>
          </View>
        ) : (
          klaar &&
          id && (
            <View style={{ width: breed, height: (breed * 9) / 16 }}>
              <Speler video={id} onKlaar={sluit} onFout={mislukt} />
            </View>
          )
        )}
        <View style={{ position: 'absolute', top: 12, left: (Math.max(kant, (width - breed) / 2) - 48) / 2 }}>
          <Round label="Sluit de trailer" icon="kruis" box={48} onPress={sluit} />
        </View>
      </View>
    </ToneContext>
  )
}
