import { useStore } from '@mini/shared/lib/store'
import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { scenes, type TrailerKaart } from '../kaarten'
import { plek, stroom } from '../stand'
import { Beeld } from './Beeld'

/** Zo lang staat een beeld uit de film. Dit zijn geen overgangen van schermen, dus ze staan niet in motion.tsx. */
const DUUR = 3600
const WISSEL = 900
/** Films zijn breder dan de video: zo vallen de zwarte balken boven en onder buiten het scherm. */
const ZONDER_BALKEN = 1.36
/** Zoveel schuift het beeld heen en weer, als deel van de schermbreedte. Staand past er maar een vijfde van een film in beeld, zo zie je er meer van. */
const SCHUIF = 0.75

/**
 * Een trailer schermvullend, zonder dat hij speelt: drie beelden uit de film die langzaam schuiven en in elkaar overgaan.
 * De film zelf mag hier niet: YouTube verbiedt iets op de speler te leggen, en vegen of tikken erop.
 */
export function Scenes({ kaart, hoog, breed }: { kaart: TrailerKaart; hoog: number; breed: number }) {
  const index = useStore(plek)
  const aan = useStore(stroom).rij[index]?.id === kaart.id
  const [n, setN] = useState(0)
  const [mis, setMis] = useState(false)
  const beelden = scenes(kaart.video)
  const v = useSharedValue(0.5)
  useEffect(() => {
    if (!aan || mis) return
    const klok = setInterval(() => setN((x) => (x + 1) % beelden.length), DUUR)
    v.set(withRepeat(withTiming(1, { duration: DUUR * 2, easing: Easing.inOut(Easing.sin) }), -1, true))
    return () => {
      clearInterval(klok)
      v.set(withTiming(0.5, { duration: WISSEL }))
    }
  }, [aan, mis, beelden.length, v])
  const ruim = breed * SCHUIF
  const schuif = useAnimatedStyle(() => ({ transform: [{ translateX: (0.5 - v.get()) * ruim }] }))
  const schaal = mis ? 1 : ZONDER_BALKEN
  return (
    <Animated.View style={[StyleSheet.absoluteFill, schuif]}>
      {mis ? (
        <Beeld kaart={kaart} style={{ position: 'absolute', top: 0, height: hoog, left: -ruim / 2, width: breed + ruim }} accessible={false} />
      ) : (
        <Image
          source={{ uri: beelden[n] }}
          placeholder={{ uri: kaart.beeld }}
          placeholderContentFit="cover"
          contentFit="cover"
          cachePolicy="disk"
          transition={n ? WISSEL : 250}
          onError={() => setMis(true)}
          onLoad={() => void Image.prefetch(beelden[(n + 1) % beelden.length]!, 'disk')}
          style={{ position: 'absolute', top: (hoog * (1 - schaal)) / 2, height: hoog * schaal, left: -ruim / 2, width: breed + ruim }}
          accessible={false}
        />
      )}
    </Animated.View>
  )
}
