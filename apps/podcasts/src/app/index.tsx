import { openApp } from '@mini/shared/lib/apps'
import { useStore } from '@mini/shared/lib/store'
import { Chip, Pill, Round } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE, radius } from '@mini/shared/ui/theme'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isOnline } from '../bereik'
import { Balk, Hoes, Kaart, MAT, Rond } from '../components/Basis'
import { toon } from '../components/bladStand'
import { zinOp } from '../feed/tekst'
import { bezigMet, mislukt, podcastVan, restVan, useNieuw, ververs, type vind } from '../kast'
import { dag, klok, minuten, over } from '../model'
import { opgehaald, volg } from '../opslag'
import { snelheidNu, useNu, useStand, useUitStand, wissel } from '../speler'
import { useHoofdstukken, useTekst, verschilVan } from '../tekst/teksten'
import { useTinten } from '../tinten'

const LENGTES = [
  ['Alles', 0, Infinity],
  ['Tot 20 min', 0, 1230],
  ['Tot 45 min', 0, 2730],
  ['Langer', 2730, Infinity],
] as const

export default function Start() {
  const insets = useSafeAreaInsets()
  const { start } = useLocalSearchParams<{ start?: string }>()
  const v = useNu()
  const speelt = useUitStand((s) => s.speelt)
  const nieuw = useNieuw()
  const leeg = !Object.keys(useStore(volg)).length
  const online = useStore(isOnline)
  const hier = useStore(opgehaald)
  const bezig = useStore(bezigMet)
  const stuk = useStore(mislukt).length
  const [lengte, zetLengte] = useState(0)

  // Vanuit het snelmenu van het icoon of de widget
  useEffect(() => {
    if (!start) return
    router.setParams({ start: undefined })
    if (start === 'zoek') toon('zoek', { vraag: '' })
    if (start === 'speel' && !speelt) void wissel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start])

  const [, van, tot] = LENGTES[lengte]!
  const past = nieuw.filter((a) => (online ? true : hier[a.id])).filter((a) => restVan(a) >= van && restVan(a) <= tot)
  const hoofd = v || nieuw.length ? { label: v ? (speelt ? 'Pauze' : 'Speel verder') : 'Speel nieuwste', icon: speelt ? 'pauze' : 'speel', doe: () => void wissel() } as const : { label: 'Zoek een podcast', icon: 'zoek', doe: () => toon('zoek', { vraag: '' }) } as const

  return (
    <Screen
      ground={color.podcastsGrond}
      fade={color.podcastsGrond}
      toast={false}
      bar={
        <>
          {(!!v || !!nieuw.length) && <Round label="Zoek een podcast" icon="zoek" onPress={() => toon('zoek', { vraag: '' })} style={{ width: 74 }} />}
          <Pill label={hoofd.label} icon={hoofd.icon} onPress={hoofd.doe} />
          <Round label="Muziek" icon="plaat" onPress={() => openApp('muziek')} style={{ width: 74 }} />
        </>
      }
    >
      <ScrollView
        refreshControl={<RefreshControl refreshing={bezig} onRefresh={() => void ververs(true)} tintColor={color.podcastsInkt} colors={[color.podcastsInkt]} progressViewOffset={insets.top} />}
        contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: insets.top + 14, paddingBottom: aboveBar(insets.bottom), gap: 21 }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingLeft: 4 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Kop bezig={!!v} leeg={leeg} nieuw={nieuw.length} />
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Rond label="Wat komt hierna" icon="hierna" onPress={() => toon('rij')} />
            <Rond label="Mijn podcasts" icon="podcast" onPress={() => router.push('/mijn')} />
          </View>
        </View>

        {v && <Held {...v} />}

        {leeg && !v && (
          <EmptyCard title="Nog geen podcasts" text="Neem over wat je in Spotify volgt, of zoek er zelf een.">
            <Pill wide pale label="Haal op uit Spotify" onPress={() => router.push('/koppel')} />
          </EmptyCard>
        )}
        {!leeg && !v && !nieuw.length && (
          <EmptyCard title="Je bent bij" text="Alles van je podcasts is gehoord. Nieuwe afleveringen komen hier vanzelf bij." />
        )}

        {!!nieuw.length && (
          <View>
            <SectionHead title={online ? 'Nieuw' : 'Opgehaald kun je horen'} />
            {online && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -EDGE, marginBottom: 12 }} contentContainerStyle={{ paddingHorizontal: EDGE, paddingVertical: 3, gap: 8 }}>
                {LENGTES.map(([naam], i) => (
                  <Chip key={naam} label={naam} on={i === lengte} fill={color.podcastsInkt} onPress={() => zetLengte(i)} style={{ minHeight: 48 }} />
                ))}
              </ScrollView>
            )}
            <View style={{ gap: 10 }}>
              {past.slice(0, 60).map((a) => (
                <Kaart key={a.id} a={a} />
              ))}
              {!past.length && (
                <Txt color={color.soft} style={{ padding: 18 }}>
                  {online ? 'Niets van deze lengte. Kies een andere tijd.' : 'Er is niets opgehaald. Zodra je weer internet hebt, staat alles er.'}
                </Txt>
              )}
            </View>
          </View>
        )}
        {online && stuk > 0 && !bezig && (
          <Txt size={15} color={color.soft} style={{ textAlign: 'center' }}>
            {stuk === 1 ? 'Eén podcast antwoordde niet.' : `${stuk} podcasts antwoordden niet.`} Trek omlaag om het opnieuw te proberen.
          </Txt>
        )}
      </ScrollView>
    </Screen>
  )
}

function Kop({ bezig, leeg, nieuw }: { bezig: boolean; leeg: boolean; nieuw: number }) {
  const kop = useUitStand((s) => (bezig ? (s.duur ? `Nog ${minuten((s.duur - s.plek) / snelheidNu())}` : 'Luister verder') : leeg ? 'Podcasts' : nieuw ? 'Iets nieuws' : 'Alles gehoord'))
  const sub = useUitStand((s) => (bezig ? (s.speelt && s.duur ? `Klaar om ${over((s.duur - s.plek) / snelheidNu())}` : `Je was bij ${klok(s.plek)}`) : leeg ? 'Alles wat je volgt, op één plek' : nieuw ? `${nieuw} ${nieuw === 1 ? 'aflevering' : 'afleveringen'}` : 'Niets meer te doen'))
  return (
    <>
      <Title size={38} numberOfLines={1} adjustsFontSizeToFit>
        {kop}
      </Title>
      <Txt size={16} color={color.soft} style={{ marginTop: 6 }}>
        {sub}
      </Txt>
    </>
  )
}

/** Waar je mee bezig bent, in de kleur van de hoes, met de laatste zin die je hoorde. */
function Held({ a, p }: NonNullable<ReturnType<typeof vind>>) {
  const { diep } = useTinten(podcastVan(p.id) ?? p)
  const s = useStand()
  const tekst = useTekst(a)
  const hfd = useHoofdstukken(a)
  const regels = tekst.stand === 'klaar' ? tekst.regels : null
  const gehoord = regels?.[zinOp(regels, s.plek - verschilVan(a, s.duur, tekst.stand === 'klaar' && tekst.gemaakt) + 0.4)]?.z
  const zin = gehoord || a.titel
  const maat = zin.length < 62 ? 33 : zin.length < 100 ? 28 : 24
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${a.titel}`} onPress={() => router.navigate('/speler')} style={({ pressed }) => [{ backgroundColor: diep, borderRadius: radius.card, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 20 }, pressed && { opacity: 0.92 }]}>
      {/* Vaste hoogte: anders verspringt de lijst eronder bij elke zin */}
      <View style={gehoord ? { height: 112 } : undefined}>
        <Title size={maat} color={color.white} accessibilityRole="text" numberOfLines={gehoord ? Math.floor(112 / Math.round(maat * 1.12)) : 6} style={{ lineHeight: Math.round(maat * 1.12) }}>
          {zin}
        </Title>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 26, marginBottom: 18 }}>
        <Hoes url={a.hoes ?? p.hoes} naam={p.naam} maat={56} rond={12} />
        <View style={{ flex: 1 }}>
          <Txt weight={550} color={color.white} numberOfLines={1}>
            {gehoord ? a.titel : p.naam}
          </Txt>
          <Txt size={15} color={MAT} numberOfLines={1}>
            {gehoord ? p.naam : dag(a.om)}
          </Txt>
        </View>
      </View>
      <Balk plek={s.plek} duur={s.duur} hoofdstukken={hfd} />
    </Pressable>
  )
}
