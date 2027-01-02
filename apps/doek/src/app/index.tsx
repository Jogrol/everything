import { useStore } from '@mini/shared/lib/store'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color } from '@mini/shared/ui/theme'
import { night, ToneContext } from '@mini/shared/ui/tone'
import { router, useIsFocused, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { open } from '../blad'
import { Balk } from '../components/Balk'
import { Kaart } from '../components/Kaart'
import { opDatum, type AvondKaart, type Kaart as K, type Tab, type TrailerKaart } from '../kaarten'
import { bezig, kiesTab, meer, plek, spring, stroom, ververs, ziet } from '../stand'

const TABS: [Tab, string][] = [
  ['voorjou', 'Voor jou'],
  ['trailers', 'Trailers'],
  ['cabaret', 'Cabaret'],
  ['concert', 'Concerten'],
]
/** Zo lang ligt een kaart stil voor hij als gezien telt. */
const RUST = 350

export default function Ontdek() {
  // Vanuit het snelmenu op het beginscherm
  const { start } = useLocalSearchParams<{ start?: string }>()
  useEffect(() => {
    if (start !== 'trailers') return
    kiesTab('trailers')
    router.setParams({ start: undefined })
  }, [start])
  return (
    <ToneContext value={night}>
      <Screen ground={night.ground} bar={<Balk op="/" />} toast={false}>
        <Stroom />
      </Screen>
    </ToneContext>
  )
}

function Stroom() {
  const { top } = useSafeAreaInsets()
  const { tab, rij } = useStore(stroom)
  const index = useStore(plek)
  const doel = useStore(spring)
  const haalt = useStore(bezig)
  const voor = useIsFocused()
  const [maat, setMaat] = useState({ hoog: 0, breed: 0 })
  const [stil, setStil] = useState(true)
  const lijst = useRef<FlatList<K>>(null)
  const tabs = useRef<ComponentRef<typeof ScrollView>>(null)
  const plaats = useRef<Partial<Record<Tab, number>>>({})
  // Het gekozen tabblad staat altijd helemaal in beeld, ook als Claude het kiest
  useEffect(() => tabs.current?.scrollTo({ x: Math.max(0, (plaats.current[tab] ?? 0) - 90) }), [tab])
  const boven = top + 62 + Math.max(0, (maat.hoog - 700) * 0.1)
  const { hoog, breed } = maat

  // Claude, een tabblad of een regel uit een andere lijst wil ergens heen
  useEffect(() => {
    if (!doel || !hoog) return
    lijst.current?.scrollToOffset({ offset: doel.index * hoog, animated: doel.zacht })
    if (!doel.zacht) setStil(true)
    spring.set(null)
  }, [doel, hoog])

  const hier = rij[index]
  useEffect(() => {
    if (!hier || !stil || !voor) return
    const klok = setTimeout(() => ziet(index), RUST)
    return () => clearTimeout(klok)
  }, [hier?.id, index, stil, voor])
  useEffect(() => {
    if (rij.length && index > rij.length - 6) meer()
  }, [index, rij])

  const klaar = (y: number) => {
    if (!hoog) return
    plek.set(Math.max(0, Math.min(Math.round(y / hoog), rij.length)))
    setStil(true)
  }
  const onMeer = useCallback((kaart: AvondKaart) => open({ soort: 'meer', kaart }), [])
  const onDag = useCallback((kaart: AvondKaart) => open({ soort: 'dag', kaart }), [])
  const onFilm = useCallback((kaart: TrailerKaart) => router.push({ pathname: '/film', params: { id: kaart.video } }), [])

  // Onder de liggende trailer draait dit scherm mee; de kaarten houden dan hun maat
  const meet = (e: LayoutChangeEvent) => {
    const { height, width } = e.nativeEvent.layout
    if (!hoog || height > width) setMaat({ hoog: height, breed: width })
  }

  return (
    <View style={{ flex: 1 }} onLayout={meet}>
      {hoog > 0 && rij.length > 0 && (
        <FlatList
          key={`${tab} ${hoog}`}
          ref={lijst}
          data={rij}
          keyExtractor={(k, i) => `${i} ${k.id}`}
          renderItem={({ item }) => <Kaart kaart={item} hoog={hoog} breed={breed} boven={boven} onMeer={onMeer} onDag={onDag} onFilm={onFilm} />}
          getItemLayout={(_, i) => ({ length: hoog, offset: hoog * i, index: i })}
          initialScrollIndex={Math.min(index, rij.length - 1)}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          windowSize={5}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          onScrollBeginDrag={() => setStil(false)}
          onMomentumScrollEnd={(e) => klaar(e.nativeEvent.contentOffset.y)}
          onScrollEndDrag={(e) => !e.nativeEvent.velocity?.y && e.nativeEvent.contentOffset.y % hoog < 1 && klaar(e.nativeEvent.contentOffset.y)}
          ListFooterComponent={
            opDatum(tab) ? (
              <Midden hoog={hoog} titel={tab === 'concert' ? 'Dat waren alle concerten' : 'Dat was al het cabaret'} tekst="Trailers zijn er altijd nog meer.">
                <Pill label="Naar de trailers" wide onPress={() => kiesTab('trailers')} />
              </Midden>
            ) : undefined
          }
        />
      )}
      {hoog > 0 && !rij.length && (
        <Midden hoog={hoog} titel={haalt ? 'Even ophalen' : 'Geen verbinding'} tekst={haalt ? 'De eerste keer duurt dat een paar tellen.' : 'Doek kon niets ophalen. Kijk of je internet hebt.'}>
          {haalt ? <ActivityIndicator color={color.doek} size="large" /> : <Pill label="Probeer opnieuw" wide onPress={() => void ververs(true)} />}
        </Midden>
      )}
      <ScrollView
        ref={tabs}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabs, { top: top + 4 }]}
        contentContainerStyle={{ paddingHorizontal: 10 }}
      >
        {TABS.map(([id, naam]) => (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: id === tab }} onPress={() => kiesTab(id)} onLayout={(e) => void (plaats.current[id] = e.nativeEvent.layout.x)} style={[styles.tab, id === tab && styles.gekozen]}>
            <Txt weight={550} color={id === tab ? color.white : '#FFFFFFC4'}>
              {naam}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
      <View style={[styles.instellingen, { top: top + 4 }]}>
        <Round label="Instellingen" icon="schuif" box={48} onPress={() => open({ soort: 'instellingen' })} />
      </View>
    </View>
  )
}

function Midden({ hoog, titel, tekst, children }: { hoog: number; titel: string; tekst: string; children: React.ReactNode }) {
  const { bottom } = useSafeAreaInsets()
  return (
    <View style={{ height: hoog, justifyContent: 'center', paddingHorizontal: 30, paddingBottom: aboveBar(bottom), gap: 12 }}>
      <Title size={38}>{titel}</Title>
      <Txt color={night.soft}>{tekst}</Txt>
      <View style={{ marginTop: 14 }}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  tabs: { position: 'absolute', left: 0, right: 58, height: 50 },
  instellingen: { position: 'absolute', right: 8 },
  tab: { height: 48, paddingHorizontal: 12, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  gekozen: { borderBottomColor: color.doek },
})
