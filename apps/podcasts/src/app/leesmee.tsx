import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { plain } from '@mini/shared/agent/find'
import { Quiet } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Screen } from '@mini/shared/ui/Screen'
import { Txt } from '@mini/shared/ui/Text'
import { color, EDGE } from '@mini/shared/ui/theme'
import { Redirect } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Terug, Uitleg } from '../components/Basis'
import { zoekwoord } from '../components/bladStand'
import { zinOp } from '../feed/tekst'
import { klok, type Regel } from '../model'
import { verschil } from '../opslag'
import { ga, stand, useNu, useStand } from '../speler'
import { useTekst, verschilVan, zetVerschil } from '../tekst/teksten'

/** De hele tekst, meelopend met het geluid. Een tik speelt vanaf die zin. */
export default function LeesMee() {
  const a = useNu()?.a
  const insets = useSafeAreaInsets()
  const s = useStand()
  const tekst = useTekst(a)
  const q = useStore(zoekwoord)
  const zelf = useStore(verschil)[a?.id ?? '']
  const [gelijk, zetGelijk] = useState(false)
  const lijst = useRef<FlatList<number>>(null)
  const raakt = useRef(0)
  const regels = tekst.stand === 'klaar' ? tekst.regels : null
  const schuif = a ? verschilVan(a, s.duur, tekst.stand === 'klaar' && tekst.gemaakt, zelf) : 0
  const hier = regels ? zinOp(regels, s.plek - schuif + 0.4) : 0
  const woord = plain(q)
  const tonen = useMemo(() => (regels ?? []).flatMap((r, i) => (!woord || plain(r.z).includes(woord) ? [i] : [])), [regels, woord])
  useEffect(() => () => zoekwoord.set(''), [])

  useEffect(() => void (woord && lijst.current?.scrollToOffset({ offset: 0, animated: false })), [woord])
  // Loopt mee, behalve als je zelf net aan het lezen bent
  useEffect(() => {
    if (woord || gelijk || !regels || Date.now() - raakt.current < 6000) return
    lijst.current?.scrollToIndex({ index: hier, viewPosition: 0.35, animated: true })
  }, [hier, woord, gelijk, regels])

  if (!a) return <Redirect href="/" />
  const kies = (r: Regel) => {
    if (!gelijk) return void ga(r.s + schuif)
    zetVerschil(a.id, Math.round((stand.get().plek - r.s) * 10) / 10)
    zetGelijk(false)
    raakt.current = 0
    toast('De tekst loopt weer gelijk')
  }
  return (
    <Screen ground={color.podcastsGrond} fade={color.podcastsGrond} toast={false}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: EDGE, paddingBottom: 8, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Terug icon="neer" />
          <Field placeholder="Zoek in deze aflevering" accessibilityLabel="Zoek in deze aflevering" value={q} onChangeText={zoekwoord.set} autoCorrect={false} returnKeyType="search" style={{ flex: 1, borderRadius: 27 }} />
        </View>
        {regels && !woord && (gelijk ? <Uitleg>Tik op de zin die je nu hoort. Dan loopt de tekst weer gelijk.</Uitleg> : <Quiet label="Loopt de tekst niet gelijk?" ink={color.soft} onPress={() => zetGelijk(true)} style={{ alignSelf: 'center' }} />)}
      </View>
      {regels ? (
        <FlatList
          ref={lijst}
          data={tonen}
          keyExtractor={String}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          onScrollBeginDrag={() => void (raakt.current = Date.now())}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            lijst.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
            setTimeout(() => lijst.current?.scrollToIndex({ index: Math.min(index, tonen.length - 1), viewPosition: 0.35, animated: false }), 120)
          }}
          contentContainerStyle={{ paddingHorizontal: EDGE - 6, paddingBottom: insets.bottom + 90 }}
          ListEmptyComponent={<Uitleg>Dat woord valt niet in deze aflevering.</Uitleg>}
          renderItem={({ item: i }) => {
            const r = regels[i]!
            const vorige = regels[i - 1]
            const kop = !!woord || !vorige || vorige.wie !== r.wie || Math.floor(r.s / 60) !== Math.floor(vorige.s / 60)
            return <Zin r={r} tijd={klok(r.s + schuif)} kop={kop} nu={i === hier} onPress={() => kies(r)} />
          }}
        />
      ) : (
        <View style={{ padding: EDGE }}>
          <Uitleg>{tekst.stand === 'laadt' ? 'De tekst komt eraan.' : 'Van deze aflevering is nog geen tekst.'}</Uitleg>
        </View>
      )}
    </Screen>
  )
}

const Zin = ({ r, tijd, kop, nu, onPress }: { r: Regel; tijd: string; kop: boolean; nu: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityState={{ selected: nu }} onPress={onPress} style={({ pressed }) => [{ minHeight: 48, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18 }, nu && { backgroundColor: '#DDE9C6' }, pressed && { opacity: 0.6 }]}>
    {kop && (
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
        <Txt size={15} weight={550} color={color.podcastsInkt}>
          {r.wie}
        </Txt>
        <Txt size={15} color={color.podcastsInkt}>
          {tijd}
        </Txt>
      </View>
    )}
    <Txt size={19} style={{ lineHeight: 26 }}>
      {r.z}
    </Txt>
  </Pressable>
)
