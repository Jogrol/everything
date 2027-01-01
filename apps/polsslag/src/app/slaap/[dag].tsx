import { Round } from '@mini/shared/ui/Buttons'
import { Opening, useOpening } from '@mini/shared/ui/motion'
import { Screen } from '@mini/shared/ui/Screen'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, EDGE } from '@mini/shared/ui/theme'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Groei } from '../../components/Beweeg'
import { BalkRegel, Getal, Teller, Kaart, KANT, kiesKleur, Tegel } from '../../components/Basis'
import { dagNaam, datumTekst, minuutVan, plus, vandaag } from '../../garmin/datum'
import { useDagen } from '../../garmin/opslag'
import { dagTekst, duurTekst, klok, nl, uurMin } from '../../reken/tekst'

const HOOG = 170

export default function Slaap() {
  const params = useLocalSearchParams<{ dag: string }>()
  const begin = /^\d{4}-\d\d-\d\d$/.test(params.dag) ? params.dag : vandaag()
  const [dag, zetDag] = useState(begin)
  const dagen = useDagen()
  const router = useRouter()
  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')))
  const insets = useSafeAreaInsets()
  const d = dagen[dag]
  const n = d?.nacht
  const week = Array.from({ length: 7 }, (_, i) => plus(begin, i - 6)).map((iso) => ({ iso, nacht: dagen[iso]?.nacht }))
  // Minuten sinds middernacht; voor twaalven is dat negatief
  const tijden = week.flatMap(({ iso, nacht }) => (nacht ? [minuutVan(nacht.van, iso), minuutVan(nacht.tot, iso)] : []))
  const [vroeg, laat] = [Math.min(...tijden), Math.max(...tijden)]
  const y = (m: number) => ((m - vroeg) / Math.max(1, laat - vroeg)) * HOOG
  const fasen = n
    ? (
        [
          ['Wakker', n.wakker, color.polsslagWakker],
          ['Droom', n.droom, color.polsslagZacht],
          ['Licht', n.licht, color.polsslagMidden],
          ['Diep', n.diep, color.polsslagDiep],
        ] as const
      ).filter((f) => f[1] !== undefined)
    : []
  const meest = Math.max(1, ...fasen.map((f) => f[1]!))
  const feiten = [
    ['Variatie', d?.variatie && nl(d.variatie), 'ms'],
    ['Hartslag', n?.hart && nl(n.hart), ''],
    ['Adem', n?.adem && nl(n.adem), 'p/m'],
  ] as const

  return (
    <Opening {...opening} ground={color.polsslagGrond}>
      <Screen ground={color.polsslagGrond}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Round label="Terug" icon="terug" size={23} box={50} fill={color.white} onPress={close} />
            <Txt weight={550} color={color.soft}>
              {dag === vandaag() ? 'Vannacht' : dagTekst(dag)}
            </Txt>
          </View>
          <View style={{ paddingHorizontal: KANT, marginTop: 20, minHeight: 84, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            {n ? <Teller v={n.duur} toon={uurMin} e="u" /> : <Title size={32}>Niet gemeten</Title>}
            {n && (
              <View style={{ alignItems: 'flex-end', paddingBottom: 8 }}>
                {!!n.score && (
                  <Txt weight={550} color={color.polsslag}>
                    Score {nl(n.score)}
                  </Txt>
                )}
                <Txt color={color.soft} style={{ marginTop: 1 }}>
                  {klok(n.van)} tot {klok(n.tot)}
                </Txt>
              </View>
            )}
          </View>

          {fasen.length > 0 && (
            <View style={{ marginTop: 22, paddingHorizontal: KANT }}>
              {fasen.map(([naam, min, kleur], i) => (
                <BalkRegel key={naam} rij={i} ruim naam={naam} breed={58} deel={min! / meest} kleur={kleur} waarde={duurTekst(min! * 60)} />
              ))}
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: EDGE, marginTop: 22 }}>
            {feiten.map(([naam, w, e]) => (
              <Tegel key={naam} naam={naam} hoog={96} label={`${naam}, ${w || 'niet gemeten'} ${w ? e : ''}`}>
                <Getal size={28} w={w || '–'} e={w ? e : ''} />
              </Tegel>
            ))}
          </View>

          <Kaart titel={begin === vandaag() ? 'Deze week' : 'De week ervoor'}>
            <View style={{ flexDirection: 'row', marginHorizontal: -8 }}>
              {week.map(({ iso, nacht }, i) => {
                const aan = iso === dag
                return (
                  <Pressable key={iso} accessibilityRole="button" accessibilityState={{ selected: aan }} accessibilityLabel={`${dagNaam(iso)} ${datumTekst(iso)}, ${nacht ? `${klok(nacht.van)} tot ${klok(nacht.tot)}` : 'niet gemeten'}`} onPress={() => zetDag(iso)} style={{ flex: 1, height: HOOG + 46 }}>
                    {nacht && <Groei richting="height" wacht={i * 40} naar={Math.max(22, y(minuutVan(nacht.tot, iso)) - y(minuutVan(nacht.van, iso)))} style={{ position: 'absolute', alignSelf: 'center', width: 22, borderRadius: 11, top: 6 + y(minuutVan(nacht.van, iso)), backgroundColor: kiesKleur(aan) }} />}
                    <Txt size={15} weight={aan ? 550 : 400} color={aan ? color.ink : color.faint} maxFontSizeMultiplier={1.15} style={{ position: 'absolute', left: 0, right: 0, bottom: 6, textAlign: 'center' }}>
                      {dagNaam(iso).slice(0, 2)}
                    </Txt>
                  </Pressable>
                )
              })}
            </View>
          </Kaart>
        </ScrollView>
      </Screen>
    </Opening>
  )
}
