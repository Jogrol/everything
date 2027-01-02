import { useStore } from '@mini/shared/lib/store'
import { Round, Segment } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { settle, Tap } from '@mini/shared/ui/motion'
import { Arrive, openSheets, useOpening } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { day, ToneContext, useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { Redirect, useFocusEffect, useIsFocused, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, Pressable, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { naarSpotify, styles } from '../components/Basis'
import { Vinkje } from '../components/Bladen'
import { toon } from '../components/bladStand'
import { Draaitafel, type Sleep } from '../components/Draaitafel'
import { knopOp } from '../components/kleur'
import { Kast, Knoppen } from '../components/OpTafel'
import { opTafel } from '../components/tafelStand'
import { kantLetter, klok, tafelVoor } from '../muziek/kanten'
import { useTint } from '../muziek/tinten'
import { bekendeLijsten, favorieten } from '../spotify/bieb'
import { naar, nummerNu, plekNu, speler, useSpeler, volgende, vorige, wissel, zetDoor, zetHerhaal } from '../spotify/speler'

export default function DraaitafelScherm() {
  const s = useSpeler()
  return nummerNu(s) ? <Speelt /> : <Redirect href="/" />
}

function Speelt() {
  const s = useSpeler()
  const appToon = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width, height } = useFrame()
  const [sleep, zetSleep] = useState<Sleep | null>(null)
  const [gereed, zetGereed] = useState(true)
  const nu = nummerNu(s)!
  const kant = s.plaat!.kanten[s.kant]!
  const n = (sleep && kant[sleep.nr]) || nu
  const tint = useTint(nu.hoesKlein)
  const liggend = width > height
  // Rechtop maar op tafel gelegd: dan draait niet Android het beeld een kwart, maar de app
  const kantel = useStore(opTafel) && !liggend
  const plat = liggend || kantel
  const k = plat ? day : appToon
  const [breed, hoog] = kantel ? [height, width] : [width, height]
  const t = useMemo(() => tafelVoor(breed, hoog, insets.top), [breed, hoog, insets.top])
  // Staand ligt de hoes midden tussen de plaat en de knoppen, met de titel ernaast. Liggend ligt hij boven de titel.
  const rand = Math.max(22, t.mx - t.r)
  const onder = t.my + t.r
  const hoes = { x: plat ? t.px + 64 * (t.r / 184) : rand, y: plat ? t.my - 166 * (t.r / 184) : onder + Math.max(14, (height - insets.bottom - 156 - onder - t.hoes) / 2), url: n.hoes }
  const grond = plat ? '#E8EBE9' : k.dark ? tint.donker : tint.licht
  const accent = k.dark ? tint.tekstDonker : tint.tekst
  const bewaard = useBewaard(nu.uri)
  const { bron, kanten } = s.plaat!
  const naarBron = () => (bron.soort === 'los' ? nu.albumId && router.push(`/album/${nu.albumId}`) : router.push(bron.soort === 'album' ? `/album/${bron.id}` : `/lijst/${bron.id}`))
  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')), { over: true })
  // Na useOpening: de terugknop vraagt de laatste het eerst, en die moet het beeld eerst rechtop zetten
  const draaitOm = useKantel(kantel, plat && s.speelt, { width, height })

  // Gekanteld is omlaag vegen iets anders, dus dan sluit dat het scherm niet
  const blijf = useMemo(() => Gesture.Pan().minDistance(8).enabled(kantel), [kantel])

  const spelen = (maat: number) => (
    <>
      <Round icon="vorige" label="Vorig nummer" box={54} size={30} onPress={() => void vorige()} />
      <Round icon={s.speelt ? 'pauze' : 'speel'} label={s.speelt ? 'Pauze' : 'Speel'} box={maat} size={maat * 0.44} fill={k.main} ink={k.mainInk} style={{ boxShadow: '0 16px 30px -14px #17191B80' }} onPress={() => void wissel()} />
      <Round icon="volgende" label="Volgend nummer" box={54} size={30} onPress={() => void volgende()} />
    </>
  )
  return (
    <Screen opening={opening} ground={grond} toast={false}>
      <StatusBar style={k.dark ? 'light' : 'dark'} hidden={plat} />
      <ToneContext value={k}>
        <GestureDetector gesture={blijf}>
          <Animated.View style={[{ width: breed, height: hoog }, draaitOm]}>
            <Arrive rise={0} pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Animated.View style={[eigen.scherm, { backgroundColor: grond }]} />
            </Arrive>
            {plat && <Kast t={t} />}
            <Draaitafel plateau={plat} s={s} t={t} tint={tint} k={k} hoes={hoes} opSleep={zetSleep} opGereed={zetGereed} />
            {plat ? (
              <Knoppen s={s} n={n} nu={nu} t={t} breed={breed} rechts={kantel ? insets.bottom : insets.right} gekanteld={kantel} tijd={<Tijd sleep={sleep} kleur={k.ink} maat={18} />} sluit={kantel ? () => opTafel.set(false) : close} />
            ) : (
              <Arrive n={1} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
                <Animated.View pointerEvents={gereed ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, eigen.komt, { opacity: gereed ? 1 : 0 }]}>
                  <View style={{ position: 'absolute', left: 16, top: insets.top + 10 }}>
                    <Round icon="neer" label="Terug" box={48} size={24} stroke={1.8} fill={knopOp(k)} onPress={close} />
                  </View>
                  <View style={{ position: 'absolute', left: 72, top: insets.top + 10 }}>
                    <Round icon="tafel" label="Leg op tafel" box={48} size={25} fill={knopOp(k)} onPress={() => opTafel.set(true)} />
                  </View>
                  <View style={{ position: 'absolute', right: width - t.px + 40, top: insets.top + 10 }}>
                    <Round icon="spotify" label="Open in Spotify" box={48} size={26} fill={knopOp(k)} onPress={() => naarSpotify(nu.uri)} />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={bron.soort === 'los' ? 'Open het album' : `Open ${bron.titel}`}
                    onPress={naarBron}
                    style={({ pressed }) => [{ position: 'absolute', left: hoes.x, right: 22, top: hoes.y, height: t.hoes, paddingLeft: t.hoes + 20, justifyContent: 'center' }, pressed && { opacity: 0.7 }]}
                  >
                    <Title size={28} numberOfLines={2} style={{ lineHeight: 32 }}>
                      {n.titel}
                    </Title>
                    <Txt numberOfLines={1} color={k.soft} style={{ marginTop: 4 }}>
                      {n.artiest}
                    </Txt>
                    <View style={{ marginTop: 10 }}>
                      <Tijd sleep={sleep} kleur={accent} />
                    </View>
                  </Pressable>
                  <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 10, paddingHorizontal: 14 }}>
                    <View style={eigen.rij}>
                      <Schakel naam="hussel" label="Door elkaar" aan={s.door} accent={accent} doe={() => void zetDoor(!s.door)} />
                      {spelen(80)}
                      <Schakel naam="herhaal" label="Herhaal dit nummer" aan={s.herhaal} accent={accent} doe={() => void zetHerhaal(!s.herhaal)} />
                    </View>
                    <View style={[eigen.rij, { marginTop: 16 }]}>
                      <Tap to={0.88} accessibilityRole="button" accessibilityLabel={`Zet ${nu.titel} in een afspeellijst`} onPress={() => toon('erbij', { nummer: nu })} style={[styles.midden, { width: 50, height: 50 }]}>
                        {bewaard ? <Vinkje aan maat={25} /> : <Icon name="erbij" size={26} stroke={1.6} />}
                      </Tap>
                      {bron.soort === 'album' && kanten.length > 1 && <Kanten kant={s.kant} aantal={kanten.length} />}
                      <Round icon="speaker" label={`Geluid uit: ${s.apparaat?.naam ?? 'nog niets'}`} box={50} size={25} onPress={() => toon('waar')} />
                      <Round icon="posten" label="Wat speelt hierna" box={50} size={25} onPress={() => toon('rij')} />
                    </View>
                  </View>
                </Animated.View>
              </Arrive>
            )}
          </Animated.View>
        </GestureDetector>
      </ToneContext>
    </Screen>
  )
}

/** Op tafel: het beeld draait een kwart en het scherm blijft aan zolang de plaat speelt. De terugknop zet het weer rechtop. */
function useKantel(kantel: boolean, wakker: boolean, { width, height }: { width: number; height: number }) {
  const voor = useIsFocused()
  const v = useSharedValue(1)
  const eerst = useRef(kantel)
  useLayoutEffect(() => {
    if (eerst.current === kantel) return
    eerst.current = kantel
    v.set(0)
    v.set(withSpring(1, settle))
  }, [kantel, v])
  useFocusEffect(
    useCallback(() => {
      if (!kantel) return
      const terug = BackHandler.addEventListener('hardwareBackPress', () => !openSheets.get() && (opTafel.set(false), true))
      return () => terug.remove()
    }, [kantel]),
  )
  useEffect(() => () => opTafel.set(false), [])
  const aan = wakker && voor
  useEffect(() => {
    if (!aan) return
    const vast = activateKeepAwakeAsync('draaitafel').catch(() => {})
    return () => void vast.then(() => deactivateKeepAwake('draaitafel')).catch(() => {})
  }, [aan])
  return useAnimatedStyle(() => {
    const over = 1 - v.get()
    return {
      opacity: Math.max(0, Math.min(1, v.get() * 1.6)),
      transform: [{ translateX: kantel ? (width - height) / 2 : 0 }, { translateY: kantel ? (height - width) / 2 : 0 }, { rotate: `${kantel ? 90 - 30 * over : 30 * over}deg` }, { scale: 1 - 0.08 * over }],
    }
  })
}

/** Staat het in je favorieten of in een lijst die al eens open was? */
function useBewaard(uri: string) {
  const fav = useStore(favorieten)
  const bekend = useStore(bekendeLijsten)
  return useMemo(() => !!fav?.some((n) => n.uri === uri) || Object.values(bekend).some((l) => l.includes(uri)), [fav, bekend, uri])
}

function Tijd({ sleep, kleur, maat = 17 }: { sleep: Sleep | null; kleur: string; maat?: number }) {
  useSpeler()
  const voor = useIsFocused()
  const [, tik] = useState(0)
  useEffect(() => {
    if (!voor) return
    const wekker = setInterval(() => speler.get().speelt && tik((n) => n + 1), 500)
    return () => clearInterval(wekker)
  }, [voor])
  return (
    <Txt testID="tijd" size={maat} weight={550} color={kleur} style={{ fontVariant: ['tabular-nums'] }}>
      {klok(sleep ? sleep.ms : plekNu(speler.get()))}
    </Txt>
  )
}

function Schakel({ naam, label, aan, accent, doe }: { naam: IconName; label: string; aan: boolean; accent: string; doe: () => void }) {
  const k = useTone()
  return (
    <Tap to={0.88} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: aan }} onPress={doe} style={[styles.midden, { width: 50, height: 50 }]}>
      <Icon name={naam} size={25} color={aan ? accent : k.soft} />
      {aan && <View style={{ position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: accent }} />}
    </Tap>
  )
}

/** A en B. Een dubbelalbum heeft er meer; dan staan de twee kanten van deze schijf er. */
function Kanten({ kant, aantal }: { kant: number; aantal: number }) {
  const k = useTone()
  const eerste = kant - (kant % 2)
  const wie = [eerste, eerste + 1].filter((i) => i < aantal)
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {eerste > 0 && <Round icon="terug" label="Vorige plaat" box={40} size={18} ink={k.soft} onPress={() => void naar(eerste - 2, 0)} />}
      <Segment fit options={wie.map((i) => [String(i), kantLetter(i), `Kant ${kantLetter(i)}`] as const)} value={String(kant)} onChange={(i) => void naar(Number(i), 0)} />
      {eerste + 2 < aantal && <Round icon="door" label="Volgende plaat" box={40} size={18} ink={k.soft} onPress={() => void naar(eerste + 2, 0)} />}
    </View>
  )
}

const eigen = StyleSheet.create({
  scherm: { flex: 1, overflow: 'hidden', transitionProperty: 'backgroundColor', transitionDuration: 800 } as object,
  komt: { transitionProperty: 'opacity', transitionDuration: 450 } as object,
  rij: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
