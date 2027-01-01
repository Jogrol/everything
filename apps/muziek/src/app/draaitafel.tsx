import { useStore } from '@mini/shared/lib/store'
import { Title, Txt } from '@mini/shared/ui/Text'
import { useFrame } from '@mini/shared/ui/useFrame'
import { Redirect, useIsFocused, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Hoes, naarSpotify, Rond, styles } from '../components/Basis'
import { Vinkje } from '../components/Bladen'
import { toon } from '../components/bladStand'
import { Draaitafel, type Sleep } from '../components/Draaitafel'
import { usePalet } from '../components/kleur'
import { Teken, type TekenNaam } from '../components/Teken'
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
  const k = usePalet()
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
  const t = useMemo(() => tafelVoor(width, height, insets.top), [width, height, insets.top])
  const schaal = t.r / 212
  const hoesPlek = useMemo(() => (liggend || s.plaat!.bron.soort === 'los' ? undefined : { x: 20, y: insets.top + 84 * schaal, maat: 244 * schaal }), [liggend, insets.top, schaal, s.plaat])
  const grond = k.donker ? tint.donker : tint.licht
  const accent = k.donker ? tint.tekstDonker : tint.tekst
  const bewaard = useBewaard(nu.uri)
  const { bron, kanten } = s.plaat!
  const naarBron = () => (bron.soort === 'los' ? nu.albumId && router.push(`/album/${nu.albumId}`) : router.push(bron.soort === 'album' ? `/album/${bron.id}` : `/lijst/${bron.id}`))
  const terug = () => (router.canGoBack() ? router.back() : router.replace('/'))

  const spelen = (maat: number) => (
    <>
      <Rond naam="vorige" label="Vorig nummer" maat={54} teken={30} vlak="transparent" doe={() => void vorige()} />
      <Pressable accessibilityRole="button" accessibilityLabel={s.speelt ? 'Pauze' : 'Speel'} onPress={() => void wissel()} style={({ pressed }) => [styles.midden, { width: maat, height: maat, borderRadius: maat / 2, backgroundColor: k.hoofd, boxShadow: '0 16px 30px -14px #17191B80' }, pressed && styles.druk]}>
        <Teken naam={s.speelt ? 'pauze' : 'speel'} maat={maat * 0.44} kleur={k.hoofdT} />
      </Pressable>
      <Rond naam="volgende" label="Volgend nummer" maat={54} teken={30} vlak="transparent" doe={() => void volgende()} />
    </>
  )
  return (
    <Animated.View style={[eigen.scherm, { backgroundColor: grond }]}>
      <StatusBar style={k.donker ? 'light' : 'dark'} hidden={liggend} />
      <Draaitafel s={s} t={t} tint={tint} k={k} hoesPlek={hoesPlek} opSleep={zetSleep} opGereed={zetGereed} />
      {liggend ? (
        <View style={{ position: 'absolute', left: t.px + 60, right: Math.max(24, insets.right), top: 0, bottom: 0, justifyContent: 'center' }}>
          <Title size={Math.min(44, height * 0.11)} numberOfLines={2} color={k.ink}>
            {n.titel}
          </Title>
          <Txt size={19} numberOfLines={1} color={k.sub} style={{ marginTop: 12 }}>
            {n.artiest}
          </Txt>
          <Tijd sleep={sleep} kleur={accent} maat={19} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 26, marginLeft: -14 }}>
            {spelen(74)}
            <Rond naam="spotify" label="Open in Spotify" teken={26} vlak="transparent" doe={() => naarSpotify(nu.uri)} />
          </View>
        </View>
      ) : (
        <Animated.View pointerEvents={gereed ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, eigen.komt, { opacity: gereed ? 1 : 0 }]}>
          <View style={{ position: 'absolute', left: 16, top: insets.top + 10 }}>
            <Rond naam="neer" label="Terug" vlak={k.knop} dikte={1.8} doe={terug} />
          </View>
          <View style={{ position: 'absolute', right: width - t.px + 40, top: insets.top + 10 }}>
            <Rond naam="spotify" label="Open in Spotify" teken={26} vlak={k.knop} doe={() => naarSpotify(nu.uri)} />
          </View>
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 10, paddingHorizontal: 14 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={bron.soort === 'los' ? 'Open het album' : `Open ${bron.titel}`} onPress={naarBron} style={({ pressed }) => [styles.regel, { gap: 16, paddingHorizontal: 8 }, pressed && { opacity: 0.7 }]}>
              <Hoes url={n.hoesKlein} maat={68} schaduw />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Title size={26} numberOfLines={1} color={k.ink} style={{ lineHeight: 32 }}>
                  {n.titel}
                </Title>
                <Txt numberOfLines={1} color={k.sub}>
                  {n.artiest}
                </Txt>
              </View>
              <Tijd sleep={sleep} kleur={accent} />
            </Pressable>
            <View style={[eigen.rij, { marginTop: 20 }]}>
              <Schakel naam="hussel" label="Door elkaar" aan={s.door} accent={accent} doe={() => void zetDoor(!s.door)} />
              {spelen(80)}
              <Schakel naam="herhaal" label="Herhaal dit nummer" aan={s.herhaal} accent={accent} doe={() => void zetHerhaal(!s.herhaal)} />
            </View>
            <View style={[eigen.rij, { marginTop: 16 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Zet ${nu.titel} in een afspeellijst`} onPress={() => toon('erbij', { nummer: nu })} style={({ pressed }) => [styles.midden, { width: 50, height: 50 }, pressed && styles.druk]}>
                {bewaard ? <Vinkje aan maat={25} /> : <Teken naam="erbij" maat={26} dikte={1.6} kleur={k.ink} />}
              </Pressable>
              {bron.soort === 'album' && kanten.length > 1 && <Kanten kant={s.kant} aantal={kanten.length} />}
              <Rond naam="speaker" label={`Geluid uit: ${s.apparaat?.naam ?? 'nog niets'}`} maat={50} teken={25} vlak="transparent" doe={() => toon('waar')} />
              <Rond naam="rij" label="Wat speelt hierna" maat={50} teken={25} vlak="transparent" doe={() => toon('rij')} />
            </View>
          </View>
        </Animated.View>
      )}
    </Animated.View>
  )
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
    <Txt testID="tijd" size={maat} weight={550} color={kleur} style={{ fontVariant: ['tabular-nums'], marginTop: maat > 17 ? 12 : 0 }}>
      {klok(sleep ? sleep.ms : plekNu(speler.get()))}
    </Txt>
  )
}

function Schakel({ naam, label, aan, accent, doe }: { naam: TekenNaam; label: string; aan: boolean; accent: string; doe: () => void }) {
  const k = usePalet()
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: aan }} onPress={doe} style={({ pressed }) => [styles.midden, { width: 50, height: 50 }, pressed && styles.druk]}>
      <Teken naam={naam} maat={25} kleur={aan ? accent : k.sub} />
      {aan && <View style={{ position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: accent }} />}
    </Pressable>
  )
}

/** A en B. Een dubbelalbum heeft er meer; dan staan de twee kanten van deze schijf er. */
function Kanten({ kant, aantal }: { kant: number; aantal: number }) {
  const k = usePalet()
  const eerste = kant - (kant % 2)
  const wie = [eerste, eerste + 1].filter((i) => i < aantal)
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {eerste > 0 && <Rond naam="terug" label="Vorige plaat" maat={40} teken={18} vlak="transparent" kleur={k.sub} doe={() => void naar(eerste - 2, 0)} />}
      <View style={{ height: 46, padding: 4, borderRadius: 23, backgroundColor: k.knop, flexDirection: 'row' }}>
        {wie.map((i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Kant ${kantLetter(i)}`} accessibilityState={{ selected: i === kant }} onPress={() => i !== kant && void naar(i, 0)} hitSlop={4} style={[styles.midden, { width: 38, height: 38, borderRadius: 19 }, i === kant && { backgroundColor: k.donker ? '#FFFFFF24' : '#FFFFFF' }]}>
            <Txt size={16} weight={650} color={i === kant ? k.ink : k.sub}>
              {kantLetter(i)}
            </Txt>
          </Pressable>
        ))}
      </View>
      {eerste + 2 < aantal && <Rond naam="door" label="Volgende plaat" maat={40} teken={18} vlak="transparent" kleur={k.sub} doe={() => void naar(eerste + 2, 0)} />}
    </View>
  )
}

const eigen = StyleSheet.create({
  scherm: { flex: 1, overflow: 'hidden', transitionProperty: 'backgroundColor', transitionDuration: 800 } as object,
  komt: { transitionProperty: 'opacity', transitionDuration: 450 } as object,
  rij: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
