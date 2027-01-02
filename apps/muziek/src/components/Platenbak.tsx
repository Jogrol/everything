import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { Tap } from '@mini/shared/ui/motion'
import { useOrigin } from '@mini/shared/ui/Opening'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, radius } from '@mini/shared/ui/theme'
import { useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { memo, useEffect, useRef, useState } from 'react'
import { FlatList, Pressable, ScrollView, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { bakTekst, type Kaart } from '../muziek/tien'
import { laadTint, useTint } from '../muziek/tinten'
import { uitleg } from '../spotify/api'
import { tien } from '../spotify/bieb'
import { albumPlaat, leg, useSpeler, wissel } from '../spotify/speler'
import { tienAndere, useTienBijhouden, vooraan } from '../spotify/tien'
import { Hoes, Melding, styles } from './Basis'
import { MiniPlaat } from './MiniPlaat'
import { NaarOntdek } from './Ontdek'
import { TABS, tabStand, type Tab } from './tabStand'
import { Vlak } from './Vlak'
import { useVoet } from './Voet'

const LINKS = 22
const TUSSEN = 24
const ICOON: Record<Tab, IconName> = { lijsten: 'posten', albums: 'album', artiesten: 'pers', nummers: 'hart' }

/** De startpagina: tien platen uit je likes om doorheen te vegen, elk half etmaal andere. */
export function Platenbak() {
  const k = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width, height } = useFrame()
  const { nu, fout, kijk } = useTienBijhouden()
  const platen = useStore(tien)?.platen ?? null
  const plek = useStore(vooraan)
  const s = useSpeler()
  const { voet, claudeSheet } = useVoet()
  const [wisselt, zetWisselt] = useState(false)
  const voor = platen?.[Math.min(plek, platen.length - 1)]
  const tint = useTint(voor?.hoesKlein ?? null)
  const tekst = bakTekst(nu, platen?.length ?? 10)

  // Alvast de kleur van de buren, dan verkleurt de pagina meteen mee
  useEffect(() => platen?.slice(Math.max(0, plek - 1), plek + 3).forEach((a) => laadTint(a.hoesKlein)), [platen, plek])

  const hoes = Math.round(Math.min(width - 114, 320, Math.max(190, height * 0.42)))
  const stap = Math.round(hoes * 1.152) + TUSSEN

  const smal = width < 380

  const andere = () => {
    zetWisselt(true)
    tienAndere()
      .then((terug) => toastUndo('Tien andere platen', terug), (f) => toast(uitleg(f)))
      .finally(() => zetWisselt(false))
  }
  const haalt = useRef(false)
  const open = useStable((a: Kaart) => router.push(`/album/${a.id}`))
  const speel = useStable((a: Kaart) => {
    if (s.plaat?.bron.id === a.id) {
      if (!s.speelt) router.push('/draaitafel')
      return void wissel()
    }
    // Nog een tik terwijl de plaat onderweg is, legt hem niet twee keer op
    if (haalt.current) return
    haalt.current = true
    albumPlaat(a.id)
      .then(
        (plaat) => {
          router.push('/draaitafel')
          void leg(plaat)
        },
        (f) => toast(uitleg(f)),
      )
      .finally(() => (haalt.current = false))
  })

  return (
    <Vlak kleur={voor ? (k.dark ? tint.donker : tint.licht) : k.ground}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: aboveBar(insets.bottom) }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: LINKS, paddingRight: 20 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Title size={38}>Muziek</Title>
            <Txt color={k.soft} style={{ marginTop: 6 }}>
              {platen?.length === 0 ? 'Je platenbak' : tekst.onder}
            </Txt>
          </View>
          <Round icon="zoek" label="Zoek muziek" box={48} size={24} fill={k.pale} onPress={() => router.push('/zoek')} />
        </View>
        {platen?.length ? (
          <>
            <Bak platen={platen} hoes={hoes} stap={stap} plek={plek} draait={s.speelt ? s.plaat?.bron.id : undefined} open={open} speel={speel}>
              <View style={{ width: width - LINKS * 2, height: hoes, justifyContent: 'center', alignItems: 'flex-start' }}>
                <Title size={32}>{tekst.straks}</Title>
                <Txt color={k.soft} style={{ marginTop: 10, marginBottom: 22 }}>
                  De bak wisselt elke ochtend en avond om zes uur.
                </Txt>
                <Pill wide icon="herhaal" label="Nu tien andere" style={{ alignSelf: 'flex-start' }} disabled={wisselt} onPress={andere} />
              </View>
            </Bak>
            <View aria-hidden style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 26 }}>
              {platen.map((a, i) => (
                <Stip key={a.id} aan={i === plek} />
              ))}
            </View>
          </>
        ) : (
          <View style={{ paddingHorizontal: 20, paddingVertical: 26 }}>
            {platen ? (
              <Melding kop="De bak is nog leeg" tekst="Bewaar in Spotify of hier een paar albums of nummers, dan liggen hier straks tien platen." knop="Zoek muziek" doe={() => router.push('/zoek')} />
            ) : fout ? (
              <Melding kop="Je platen laden niet" tekst={uitleg(fout)} knop="Probeer opnieuw" doe={kijk} />
            ) : (
              <View accessible accessibilityLabel="Laden">
                <View style={{ width: hoes, height: hoes, borderRadius: 4, backgroundColor: k.pale }} />
                <View style={{ width: hoes * 0.6, height: 24, borderRadius: 12, marginTop: 24, backgroundColor: k.pale }} />
              </View>
            )}
          </View>
        )}
        <NaarOntdek />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20 }}>
          {TABS.map(([id, naam]) => (
            <Tap
              key={id}
              accessibilityRole="button"
              onPress={() => {
                tabStand.set(id)
                router.push('/bibliotheek')
              }}
              style={[styles.regel, { flexGrow: 1, flexBasis: '45%', height: 58, gap: smal ? 8 : 11, paddingHorizontal: smal ? 12 : 16, borderRadius: radius.group, backgroundColor: k.card, boxShadow: k.cardShadow }]}
            >
              <Icon name={ICOON[id]} size={22} />
              <Txt size={16} weight={550} numberOfLines={1} style={{ flexShrink: 1, letterSpacing: -0.35 }}>
                {naam}
              </Txt>
            </Tap>
          ))}
        </View>
        {voet}
      </ScrollView>
      {claudeSheet}
    </Vlak>
  )
}

interface BakProps {
  platen: Kaart[]
  hoes: number
  stap: number
  plek: number
  draait?: string
  open: (a: Kaart) => void
  speel: (a: Kaart) => void
  /** Wat er na de laatste plaat komt. */
  children: React.ReactElement
}

function Bak({ platen, hoes, stap, plek, draait, open, speel, children }: BakProps) {
  const lijst = useRef<FlatList<Kaart>>(null)
  // Waar de bak staat volgens het vegen; wijkt `vooraan` af, dan heeft iemand anders hem verzet
  const staat = useRef(plek)
  useEffect(
    () =>
      vooraan.subscribe(() => {
        const naar = vooraan.get()
        if (staat.current === naar) return
        staat.current = naar
        lijst.current?.scrollToOffset({ offset: naar * stap, animated: true })
      }),
    [stap],
  )
  return (
    <FlatList
      // Een andere maat of andere platen: opnieuw beginnen op de goede plek
      key={`${stap}-${platen[0]!.id}`}
      ref={lijst}
      horizontal
      data={platen}
      keyExtractor={(a) => a.id}
      accessibilityLabel="Platenbak"
      initialScrollIndex={Math.min(plek, platen.length - 1)}
      getItemLayout={(_, i) => ({ length: stap, offset: stap * i, index: i })}
      initialNumToRender={3}
      windowSize={5}
      showsHorizontalScrollIndicator={false}
      snapToInterval={stap}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => {
        const i = Math.max(0, Math.min(platen.length, Math.round(nativeEvent.contentOffset.x / stap)))
        if (i === staat.current) return
        staat.current = i
        vooraan.set(i)
      }}
      contentContainerStyle={{ paddingHorizontal: LINKS, paddingTop: 26, paddingBottom: 26 }}
      ListFooterComponent={children}
      renderItem={({ item, index }) => <PlaatKaart a={item} hoes={hoes} stap={stap} voor={index === plek} draait={draait === item.id} open={open} speel={speel} />}
    />
  )
}

/** Een album uit de bak. Ligt hij vooraan, dan schuift de plaat half uit de hoes. */
const PlaatKaart = memo(function PlaatKaart({ a, hoes, stap, voor, draait, open, speel }: { a: Kaart; hoes: number; stap: number; voor: boolean; draait: boolean; open: (a: Kaart) => void; speel: (a: Kaart) => void }) {
  const k = useTone()
  const tint = useTint(a.hoesKlein)
  const kaart = useOrigin(4, { color: k.dark ? tint.donker : tint.licht })
  const naarAlbum = () => kaart.from(() => open(a))
  const uit = useAnimatedStyle(() => {
    const t = { duration: 700, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }
    return { transform: [{ translateX: withTiming(voor ? hoes * 0.18 : 0, t) }, { rotate: withTiming(voor ? '38deg' : '0deg', t) }] }
  })
  const naam = `${a.titel} van ${a.artiest}`
  return (
    <View ref={kaart.ref} collapsable={false} style={{ width: stap - TUSSEN, marginRight: TUSSEN }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${naam}, ${a.jaar}. ${a.waarom}`} onPress={naarAlbum} style={({ pressed }) => ({ height: hoes, opacity: pressed ? 0.85 : 1 })}>
        <Animated.View ref={kaart.part('plaat')} style={[{ position: 'absolute', left: 6, top: 6 }, uit]}>
          <MiniPlaat maat={hoes - 12} kl={tint.kl} zacht={tint.zacht} draait={voor && draait} />
        </Animated.View>
        <View ref={kaart.part('hoes')} collapsable={false} style={{ width: hoes }}>
          <Hoes url={a.hoes} maat={hoes} schaduw />
        </View>
      </Pressable>
      <View style={[styles.regel, { gap: 12, marginTop: 20 }]}>
        <Pressable aria-hidden tabIndex={-1} onPress={naarAlbum} style={{ flex: 1, minWidth: 0 }}>
          <View ref={kaart.part('titel', { size: 28 })} collapsable={false}>
            <Title size={28} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {a.titel}
            </Title>
          </View>
          <Txt numberOfLines={1} style={{ marginTop: 3 }}>
            {[a.artiest, a.jaar].filter(Boolean).join(', ')}
          </Txt>
          <Txt size={15} color={k.soft} numberOfLines={1} style={{ marginTop: 2 }}>
            {a.waarom}
          </Txt>
        </Pressable>
        <Round icon={draait ? 'pauze' : 'speel'} label={`${draait ? 'Pauzeer' : 'Speel'} ${naam}`} box={60} size={28} fill={k.main} ink={k.mainInk} onPress={() => speel(a)} />
      </View>
    </View>
  )
})

function Stip({ aan }: { aan: boolean }) {
  const k = useTone()
  const breed = useAnimatedStyle(() => ({ width: withTiming(aan ? 22 : 6, { duration: 300 }), opacity: withTiming(aan ? 1 : 0.25, { duration: 300 }) }))
  return <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: k.ink }, breed]} />
}
