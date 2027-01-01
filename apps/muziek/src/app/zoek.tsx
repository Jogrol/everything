import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { Round } from '@mini/shared/ui/Buttons'
import { SectionHead } from '@mini/shared/ui/Cards'
import { Field } from '@mini/shared/ui/Field'
import { Txt } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Melding, styles, Wachten } from '../components/Basis'
import { AlbumTegel, LijstRij, NummerRij } from '../components/Rijen'
import { Vlak } from '../components/Vlak'
import { uitleg } from '../spotify/api'
import { gezocht, onthoudZoek, zoek, type Treffers } from '../spotify/bieb'
import { leg, losPlaat, nummerNu, useSpeler } from '../spotify/speler'
import type { Nummer } from '../spotify/vormen'

export default function ZoekScherm() {
  const k = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const nu = nummerNu(useSpeler())
  const eerder = useStore(gezocht)
  // Met een zoekterm erbij als Claude hier iets zoekt
  const { q: gevraagd } = useLocalSearchParams<{ q?: string }>()
  const [tekst, zetTekst] = useState(gevraagd ?? '')
  const [vorig, zetVorig] = useState(gevraagd)
  if (gevraagd !== vorig) {
    zetVorig(gevraagd)
    zetTekst(gevraagd ?? '')
  }
  const [uit, zetUit] = useState<{ q: string; treffers: Treffers | null; fout: unknown } | null>(null)
  const [keer, zetKeer] = useState(0)
  const q = tekst.trim()

  useEffect(() => {
    if (!q) return
    let weg = false
    // Even wachten tot je uitgetypt bent: elke vraag aan Spotify telt mee
    const wekker = setTimeout(() => {
      zoek(q).then(
        (treffers) => !weg && zetUit({ q, treffers, fout: null }),
        (fout) => !weg && zetUit({ q, treffers: null, fout }),
      )
    }, 450)
    return () => {
      weg = true
      clearTimeout(wekker)
    }
  }, [q, keer])

  const r = q ? uit?.treffers : null
  const fout = q && uit?.q === q ? uit.fout : null
  const onthoud = () => q && onthoudZoek(q)
  const speel = useStable((n: Nummer) => {
    onthoud()
    router.push('/draaitafel')
    void leg(losPlaat(n))
  })
  const niets = !!r && uit?.q === q && !r.nummers.length && !r.albums.length && !r.lijsten.length
  const tegel = Math.min(220, Math.floor((width - 56) / 2))

  return (
    <Vlak>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: aboveBar(insets.bottom) + 10, paddingHorizontal: 20 }}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={Keyboard.dismiss}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Round icon="terug" label="Terug" box={48} size={23} fill={k.pale} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Field autoFocus={!gevraagd} accessibilityLabel="Zoek muziek" placeholder="Zoek in Spotify" value={tekst} onChangeText={zetTekst} onSubmitEditing={onthoud} returnKeyType="search" autoCorrect={false} style={{ borderRadius: 27, paddingRight: 52 }} />
            {!!tekst && <Round label="Wis" icon="kruis" size={19} box={48} style={{ position: 'absolute', right: 3, top: 3 }} onPress={() => zetTekst('')} />}
          </View>
        </View>
        {!q && !!eerder.length && (
          <Stuk titel="Laatst gezocht">
            {eerder.map((x) => (
              <Pressable key={x} accessibilityRole="button" onPress={() => zetTekst(x)} style={({ pressed }) => [styles.regel, { minHeight: 56, borderBottomWidth: 1, borderColor: k.line }, pressed && { opacity: 0.6 }]}>
                <Txt size={18} weight={550}>
                  {x}
                </Txt>
              </Pressable>
            ))}
          </Stuk>
        )}
        {/* Aanraken van een uitkomst is het teken dat de zoekterm goed was */}
        <View onTouchEnd={onthoud}>
          {!!r?.nummers.length && (
            <Stuk titel="Nummers">
              {r.nummers.map((n) => (
                <NummerRij
                  key={n.uri}
                  n={n}
                  aan={nu?.uri === n.uri}
                  speel={speel}
                />
              ))}
            </Stuk>
          )}
          {!!r?.albums.length && (
            <Stuk titel="Albums">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 22 }}>
                {r.albums.map((a) => (
                  <AlbumTegel key={a.id} a={a} breed={tegel} sub={a.artiest} />
                ))}
              </View>
            </Stuk>
          )}
          {!!r?.lijsten.length && (
            <Stuk titel="Afspeellijsten">
              {r.lijsten.map((l) => (
                <LijstRij key={l.id} l={l} />
              ))}
            </Stuk>
          )}
        </View>
        {niets && <View style={{ marginTop: 22 }}><Melding kop="Niets gevonden" tekst="Spotify kent dit niet. Probeer een ander woord." /></View>}
        {!!fout && <View style={{ marginTop: 22 }}><Melding kop="Zoeken lukt niet" tekst={uitleg(fout)} knop="Probeer opnieuw" doe={() => zetKeer((n) => n + 1)} /></View>}
        {!!q && !r && !fout && <Wachten maat={48} />}
      </ScrollView>
    </Vlak>
  )
}

function Stuk({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 26 }}>
      <SectionHead title={titel} />
      {children}
    </View>
  )
}
