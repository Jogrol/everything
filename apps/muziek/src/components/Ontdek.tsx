import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Tap } from '@mini/shared/ui/motion'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, radius } from '@mini/shared/ui/theme'
import { useTone } from '@mini/shared/ui/tone'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { leesLabel, leesplekken } from '../muziek/artikel'
import { aangevuld, VAKKEN, type Tip } from '../muziek/ontdek'
import { SpotifyFout, uitleg } from '../spotify/api'
import { voorraad } from '../spotify/bieb'
import { bekeken, verse, vulAan, vult } from '../spotify/ontdek'
import { Hoes, Melding, styles } from './Basis'
import { AlbumTegel } from './Rijen'
import { Vlak } from './Vlak'

const zeg = (fout: unknown) => (fout instanceof SpotifyFout ? uitleg(fout) : 'De muzieksites zijn nu niet te bereiken.')

/** Twintig albums van buiten je eigen kast, om de twee dagen aangevuld uit recensies. */
export function Ontdek() {
  const k = useTone()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const v = useStore(voorraad)
  const bezig = useStore(vult)
  const [fout, zetFout] = useState<unknown>(null)
  const [trekt, zetTrekt] = useState(false)
  const kolommen = Math.max(2, Math.floor((width - 24) / 200))
  const tegel = Math.floor((width - 40 - 16 * (kolommen - 1)) / kolommen)
  const nieuw = new Set(verse(v).map((t) => t.id))
  // De eerste keer is alles nieuw, dan zegt het niets
  const deels = nieuw.size < (v?.tips.length ?? 0)

  const haal = async (nu = false) => {
    zetFout(null)
    try {
      const n = await vulAan(nu)
      if (nu) toast(n ? `${n} ${n === 1 ? 'nieuw album' : 'nieuwe albums'} erbij` : 'Er is nog niets nieuws')
    } catch (f) {
      zetFout(f)
      if (voorraad.get()?.tips.length) toast(zeg(f))
    }
  }
  useEffect(() => {
    void haal()
  }, [])
  // Zolang je hier bent is alles gezien, ook wat er net bij komt
  useEffect(() => bekeken(), [v?.gevuld])

  return (
    <Vlak>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: aboveBar(insets.bottom) + 10, paddingHorizontal: 20 }}
        refreshControl={<RefreshControl refreshing={trekt} onRefresh={() => (zetTrekt(true), void haal(true).finally(() => zetTrekt(false)))} progressViewOffset={insets.top} />}
      >
        <Round icon="terug" label="Terug" box={48} size={23} fill={k.pale} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Title size={38} style={{ marginTop: 18 }}>
          Ontdek
        </Title>
        <Txt color={k.soft} style={{ marginTop: 6 }}>
          {bezig ? 'Recensies lezen en albums zoeken…' : v?.tips.length ? `${aangevuld(new Date(), v.gevuld, deels ? nieuw.size : 0)}. Elke twee dagen komen er een paar bij.` : 'Albums van buiten je eigen kast.'}
        </Txt>
        {v?.tips.length ? (
          VAKKEN.map(([vak, kop, uitleg]) => {
            const tips = v.tips.filter((t) => t.vak === vak)
            return (
              !!tips.length && (
                <View key={vak} style={{ marginTop: 34 }}>
                  <Title size={26}>{kop}</Title>
                  <Txt size={15} color={k.soft} style={{ marginTop: 4, marginBottom: 16 }}>
                    {uitleg}
                  </Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 18 }}>
                    {tips.map((t) => (
                      <View key={t.id} style={{ width: tegel }}>
                        <AlbumTegel a={t} breed={tegel} sub={[t.artiest, t.jaar].filter(Boolean).join(', ')} onder={t.waarom} nieuw={deels && nieuw.has(t.id)} />
                        <Lees tip={t} />
                      </View>
                    ))}
                  </View>
                </View>
              )
            )
          })
        ) : bezig || !(fout || v) ? (
          <View accessible accessibilityLabel="Laden" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 34 }}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={{ width: tegel, height: tegel, borderRadius: 4, backgroundColor: k.pale }} />
            ))}
          </View>
        ) : (
          <View style={{ marginTop: 26 }}>
            <Melding kop={fout ? 'Ontdek laadt niet' : 'Nog niets gevonden'} tekst={fout ? zeg(fout) : 'Probeer het straks nog eens.'} knop="Probeer opnieuw" doe={() => void haal(true)} />
          </View>
        )}
      </ScrollView>
    </Vlak>
  )
}

/** Onder elk album direct naar het stuk, zonder eerst het album te openen. */
function Lees({ tip }: { tip: Tip }) {
  const k = useTone()
  return leesplekken(tip).map((l) => (
    <Pressable key={l.link} accessibilityRole="link" accessibilityLabel={`${leesLabel(l)}: ${tip.titel}`} onPress={() => void Linking.openURL(l.link)} style={({ pressed }) => [styles.regel, { minHeight: 44, gap: 7 }, pressed && { opacity: 0.6 }]}>
      <Icon name="link" size={17} color={k.ink} />
      <Txt size={15} weight={550} numberOfLines={1} style={{ flex: 1 }}>
        {leesLabel(l)}
      </Txt>
    </Pressable>
  ))
}

/** De ingang op de startpagina, met de nieuwste drie. */
export function NaarOntdek() {
  const k = useTone()
  const router = useRouter()
  const { width } = useFrame()
  const v = useStore(voorraad)
  const nieuw = verse(v)
  const ongezien = v && v.bekeken < v.gevuld ? nieuw.length : 0
  const voor = [...nieuw, ...(v?.tips ?? [])].filter((t, i, l) => l.indexOf(t) === i).slice(0, width < 380 ? 2 : 3)
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={ongezien ? `Ontdek, ${ongezien} nieuw` : 'Ontdek'}
      onPress={() => router.push('/ontdek')}
      style={[styles.regel, { height: 84, gap: 8, marginHorizontal: 20, marginBottom: 10, paddingLeft: 18, paddingRight: 14, borderRadius: radius.group, backgroundColor: k.card, boxShadow: k.cardShadow }]}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={18} weight={550}>
          Ontdek
        </Txt>
        <Txt size={15} color={k.soft} numberOfLines={1}>
          {ongezien ? `${ongezien} nieuw` : 'Buiten je kast'}
        </Txt>
      </View>
      {voor.map((t) => (
        <Hoes key={t.id} url={t.hoesKlein} maat={52} />
      ))}
      <Icon name="door" size={20} color={k.soft} />
    </Tap>
  )
}
