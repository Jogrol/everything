import { useStore } from '@mini/shared/lib/store'
import { toastUndo } from '@mini/shared/lib/toast'
import { Glyph } from '@mini/shared/ui/Glyph'
import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { settle, Tap } from '@mini/shared/ui/motion'
import { Arrive, Shared, useOpening } from '@mini/shared/ui/Opening'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, EDGE } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { Redirect, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GLAS, Hoes, MAT, Rond, Terug } from '../components/Basis'
import { toon } from '../components/bladStand'
import { Spoel } from '../components/Spoel'
import { zinOp } from '../feed/tekst'
import { podcastVan, type vind } from '../kast'
import { keer, klok, minuten } from '../model'
import { maakt, toonstand, sonos, zinnen } from '../opslag'
import { ga, gaMetTerug, snelheidNu, spring, useNu, useStand, waarNaam, wissel } from '../speler'
import { hoofdstukOp, useHoofdstukken, useTekst, verschilVan } from '../tekst/teksten'
import { useTinten } from '../tinten'
import { wisselZin } from '../zinnen'

export default function Speler() {
  const v = useNu()
  // Net afgelopen zonder volgende: terug naar het begin
  return v ? <Dit {...v} /> : <Redirect href="/" />
}

function Dit({ a, p }: NonNullable<ReturnType<typeof vind>>) {
  const insets = useSafeAreaInsets()
  const { height, width } = useFrame()
  const s = useStand()
  const t = useStore(toonstand)
  const speaker = !!useStore(sonos).op
  const bewaard = useStore(zinnen)
  const bezig = useStore(maakt)[a.id] !== undefined
  const { diep } = useTinten(podcastVan(p.id) ?? p)
  const tekst = useTekst(a)
  const hfd = useHoofdstukken(a)
  const [sleep, zetSleep] = useState<number | null>(null)
  const plek = sleep ?? s.plek
  const regels = tekst.stand === 'klaar' ? tekst.regels : null
  const schuif = verschilVan(a, s.duur, tekst.stand === 'klaar' && tekst.gemaakt)
  const i = regels ? zinOp(regels, plek - schuif + 0.4) : 0
  const zin = regels?.[i]
  const inBewaard = !!zin && bewaard.some((z) => z.a === a.id && z.s === zin.s)
  const hoofdstuk = hfd[hoofdstukOp(hfd, plek)]!
  const rest = Math.max(0, s.duur - plek) / snelheidNu()
  const groot = Math.min(width - 2 * EDGE - 24, height - 440, 330)
  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')), { over: true })
  const naarZin = (n: number) => regels?.[n] && void ga(regels[n].s + schuif)

  return (
    <Screen opening={opening} ground={diep} toast={false}>
      <View style={{ flex: 1, paddingTop: insets.top + 8, paddingHorizontal: EDGE, paddingBottom: insets.bottom + 10 }}>
        <StatusBar style="light" />
        <Arrive rise={0} style={styles.rij}>
          <Terug donker icon="neer" terug={close} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${a.titel}, ${p.naam}. Naar de podcast`} onPress={() => router.push(`/podcast/${p.id}`)} style={{ flex: 1, minHeight: 50, justifyContent: 'center' }}>
            <Txt size={16} weight={550} color={color.white} numberOfLines={1}>
              {a.titel}
            </Txt>
            <Txt size={15} color={MAT} numberOfLines={1}>
              {p.naam}
            </Txt>
          </Pressable>
          <Rond donker label="Wat komt hierna" icon="hierna" onPress={() => toon('rij')} />
        </Arrive>

        {regels && zin ? (
          <View style={styles.midden}>
            <Shared name="hoes" crop radius={16} style={{ width: 72, height: 72 }}>
              <Hoes url={a.hoes ?? p.hoes} naam={p.naam} maat={72} rond={0} />
            </Shared>
            <Arrive>{i > 0 && <Buur z={regels[i - 1]!.z} label="Terug naar" onPress={() => naarZin(i - 1)} />}</Arrive>
            <View>
              {!!zin.wie && (
                <Txt size={15} weight={550} color={MAT} style={{ marginBottom: 6 }}>
                  {zin.wie}
                </Txt>
              )}
              <Shared name="zin" size={maatVan(zin.z, height)}>
                <Title size={maatVan(zin.z, height)} color={color.white} accessibilityRole="text" style={{ lineHeight: Math.round(maatVan(zin.z, height) * 1.1) }}>
                  {zin.z}
                </Title>
              </Shared>
            </View>
            <Arrive>{!!regels[i + 1] && <Buur z={regels[i + 1]!.z} label="Door naar" onPress={() => naarZin(i + 1)} />}</Arrive>
          </View>
        ) : (
          <View style={[styles.midden, { alignItems: 'center' }]}>
            <Adem aan={s.speelt} url={a.hoes ?? p.hoes} naam={p.naam} maat={Math.max(150, groot)} />
          </View>
        )}

        <Arrive n={1}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {regels ? (
              <>
                <Pil icon="kort" label="In het kort" onPress={() => toon('kort', { id: a.id, deel: 'tot' })} />
                <Pil icon="boek" label="Lees mee" onPress={() => router.push('/leesmee')} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={inBewaard ? 'Haal deze zin weg' : 'Bewaar deze zin'}
                  accessibilityState={{ selected: inBewaard }}
                  onPress={() => {
                    const terug = wisselZin(a.id, zin!)
                    toastUndo(inBewaard ? 'Zin weggehaald' : 'Zin bewaard', terug)
                  }}
                  style={({ pressed }) => [styles.rond48, { backgroundColor: inBewaard ? color.white : GLAS }, pressed && { opacity: 0.7 }]}
                >
                  <Icon name="lint" size={21} color={inBewaard ? diep : color.white} />
                </Pressable>
              </>
            ) : (
              tekst.stand !== 'laadt' && <Pil icon="boek" label={bezig ? 'Tekst wordt gemaakt' : 'Maak er tekst van'} onPress={() => toon('kort', { id: a.id, deel: 'alles' })} />
            )}
          </View>

          <View style={{ marginHorizontal: 4, marginTop: 4 }}>
            <Spoel plek={s.plek} duur={s.duur} hoofdstukken={hfd} sleep={sleep} zetSleep={zetSleep} naar={(n) => gaMetTerug(n, `Je bent nu bij ${klok(n)}`)} />
            <View style={[styles.rij, { marginTop: -10, justifyContent: 'space-between' }]}>
              <Txt size={15} color={MAT} style={styles.tijd}>
                {klok(plek)}
              </Txt>
              {hfd.length > 1 ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Hoofdstukken, nu ${hoofdstuk.naam}`} onPress={() => toon('hoofdstukken')} style={styles.hoofdstuk}>
                  <Txt size={16} weight={550} color={color.white} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {hoofdstuk.naam}
                  </Txt>
                  <Icon name="neer" size={15} color={color.white} />
                </Pressable>
              ) : (
                <View style={{ height: 48 }} />
              )}
              <Txt size={15} color={MAT} style={[styles.tijd, { textAlign: 'right' }]}>
                {s.duur ? `nog ${minuten(rest)}` : ''}
              </Txt>
            </View>
          </View>

          <View style={styles.knoppen}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Snelheid en slaaptimer, nu ${keer(snelheidNu())} keer`} onPress={() => toon('toon')} style={({ pressed }) => [styles.rond50, { backgroundColor: GLAS }, pressed && { opacity: 0.7 }]}>
              {s.slaap ? (
                <Icon name="maan" size={22} color={color.white} />
              ) : (
                <Txt size={16} weight={550} color={color.white}>
                  {keer(speaker ? 1 : t.snelheid)}×
                </Txt>
              )}
            </Pressable>
            <Sprong label="15 seconden terug" icon="sprongterug" n="15" onPress={() => void spring(-15)} />
            <Tap accessibilityRole="button" accessibilityLabel={s.speelt ? 'Pauze' : 'Speel'} accessibilityState={{ busy: s.laadt }} onPress={() => void wissel()} to={0.94} style={styles.speel}>
              <View style={s.laadt && s.speelt && { opacity: 0.4 }}>
                <Glyph name={s.speelt ? 'pauze' : 'speel'} size={36} color={diep} />
              </View>
            </Tap>
            <Sprong label="30 seconden vooruit" icon="sprongdoor" n="30" onPress={() => void spring(30)} />
            <Pressable accessibilityRole="button" accessibilityLabel={`Speelt op ${waarNaam()}`} onPress={() => toon('waar')} style={({ pressed }) => [styles.rond50, { backgroundColor: speaker ? color.white : GLAS }, pressed && { opacity: 0.7 }]}>
              <Icon name="speaker" size={22} color={speaker ? diep : color.white} />
            </Pressable>
          </View>
        </Arrive>
      </View>
    </Screen>
  )
}

/** Een korte zin mag groot, een lange moet passen. */
function maatVan(z: string, hoog: number) {
  const krap = hoog < 720 ? 0.84 : 1
  return Math.round((z.length < 60 ? 36 : z.length < 95 ? 31 : z.length < 135 ? 27 : 24) * krap)
}

const Buur = ({ z, label, onPress }: { z: string; label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${z}`} onPress={onPress} style={({ pressed }) => [{ minHeight: 48, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
    <Txt size={20} weight={500} color="#FFFFFFB8" numberOfLines={2} style={{ lineHeight: 25, letterSpacing: -0.6 }}>
      {z}
    </Txt>
  </Pressable>
)
const Pil = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.pil, pressed && { opacity: 0.7 }]}>
    <Icon name={icon} size={20} color={color.white} />
    <Txt size={16} weight={550} color={color.white} numberOfLines={1}>
      {label}
    </Txt>
  </Pressable>
)
const Sprong = ({ label, icon, n, onPress }: { label: string; icon: IconName; n: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.sprong, pressed && { opacity: 0.6 }]}>
    <Icon name={icon} size={48} color={color.white} />
    <Txt size={14} weight={550} color={color.white} style={{ position: 'absolute', letterSpacing: -0.3 }}>
      {n}
    </Txt>
  </Pressable>
)

/** Zonder tekst is de hoes zelf het beeld. Op pauze wordt hij iets kleiner. */
function Adem({ aan, url, naam, maat }: { aan: boolean; url?: string; naam: string; maat: number }) {
  const schaal = useSharedValue(aan ? 1 : 0.9)
  useEffect(() => schaal.set(withSpring(aan ? 1 : 0.9, settle)), [aan, schaal])
  const stijl = useAnimatedStyle(() => ({ transform: [{ scale: schaal.get() }] }))
  return (
    <Animated.View style={stijl}>
      <Arrive n={5} rise={0} style={[StyleSheet.absoluteFill, { borderRadius: 32, boxShadow: '0 30px 50px -22px #00000099' }]} />
      <Shared name="hoes" crop radius={32} style={{ width: maat, height: maat }}>
        <Hoes url={url} naam={naam} maat={maat} rond={0} />
      </Shared>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  rij: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  midden: { flex: 1, minHeight: 0, overflow: 'hidden', justifyContent: 'center', gap: 14, paddingHorizontal: 4, paddingVertical: 10 },
  pil: { flex: 1, height: 48, paddingHorizontal: 12, borderRadius: 24, backgroundColor: GLAS, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  rond48: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  rond50: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  tijd: { minWidth: 62, fontVariant: ['tabular-nums'] },
  hoofdstuk: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  knoppen: { height: 104, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sprong: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  speel: { width: 84, height: 84, borderRadius: 42, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
})
