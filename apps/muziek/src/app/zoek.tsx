import { useStore } from '@mini/shared/lib/store'
import { Txt, font } from '@mini/shared/ui/Text'
import { aboveBar } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Melding, Rond, styles, Wachten } from '../components/Basis'
import { usePalet } from '../components/kleur'
import { AlbumTegel, LijstRij, NummerRij } from '../components/Rijen'
import { Vlak } from '../components/Vlak'
import { uitleg } from '../spotify/api'
import { gezocht, onthoudZoek, zoek, type Treffers } from '../spotify/bieb'
import { leg, losPlaat, nummerNu, useSpeler } from '../spotify/speler'

export default function ZoekScherm() {
  const k = usePalet()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const nu = nummerNu(useSpeler())
  const eerder = useStore(gezocht)
  const [tekst, zetTekst] = useState('')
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
          <Rond naam="terug" label="Terug" teken={23} doe={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <View style={{ flex: 1, minWidth: 0, height: 52, borderRadius: 26, backgroundColor: k.vlak, boxShadow: `0 0 0 0.5px ${k.rand}`, flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 4 }}>
            <TextInput
              autoFocus
              accessibilityLabel="Zoek muziek"
              placeholder="Zoek in Spotify"
              placeholderTextColor={k.sub}
              value={tekst}
              onChangeText={zetTekst}
              onSubmitEditing={onthoud}
              returnKeyType="search"
              autoCorrect={false}
              cursorColor={k.ink}
              style={{ flex: 1, minWidth: 0, height: 52, fontSize: 18, fontFamily: font(500), color: k.ink, outlineWidth: 0 }}
            />
            {!!tekst && <Rond naam="kruis" label="Wis" maat={44} teken={19} vlak="transparent" doe={() => zetTekst('')} />}
          </View>
        </View>
        {!q && !!eerder.length && (
          <Stuk titel="Laatst gezocht">
            {eerder.map((x) => (
              <Pressable key={x} accessibilityRole="button" onPress={() => zetTekst(x)} style={({ pressed }) => [styles.regel, { minHeight: 56, borderBottomWidth: 1, borderColor: k.lijn }, pressed && { opacity: 0.6 }]}>
                <Txt size={18} weight={550} color={k.ink}>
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
                  speel={() => {
                    onthoud()
                    router.push('/draaitafel')
                    void leg(losPlaat(n))
                  }}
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
        {niets && <Melding tekst="Niets gevonden in Spotify." />}
        {!!fout && <Melding tekst={uitleg(fout)} knop="Probeer opnieuw" doe={() => zetKeer((n) => n + 1)} />}
        {!!q && !r && !fout && <Wachten maat={48} />}
      </ScrollView>
    </Vlak>
  )
}

function Stuk({ titel, children }: { titel: string; children: ReactNode }) {
  const k = usePalet()
  return (
    <View style={{ marginTop: 26 }}>
      <Txt size={15} weight={550} color={k.sub} accessibilityRole="header" style={{ marginBottom: 10 }}>
        {titel}
      </Txt>
      {children}
    </View>
  )
}
