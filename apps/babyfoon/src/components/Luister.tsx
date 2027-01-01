import { useStore } from '@mini/shared/lib/store'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Screen } from '@mini/shared/ui/Screen'
import { Txt } from '@mini/shared/ui/Text'
import { aboveBar, EDGE, radius } from '@mini/shared/ui/theme'
import { ToneContext } from '@mini/shared/ui/tone'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { NetworkStateType, useNetworkState } from 'expo-network'
import { useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { donker, licht, type Kleuren } from '../kleuren'
import { duur } from '../lijn/geluid'
import { bladOpen, keuzes } from '../lijn/keuzes'
import { alarmStil, demp, kijk, ouderStand } from '../lijn/ouder'
import { Accu } from './Accu'
import { Instellingen } from './Instellingen'
import { Kijkgat } from './Kijkgat'
import { Schijf } from './Schijf'
import { Verloop } from './Verloop'

function HoudWakker() {
  useEffect(() => {
    const aan = activateKeepAwakeAsync('luister').catch(() => {})
    // Pas loslaten als het vasthouden gelukt is: snel aan en uit gaf anders een fout
    return () => void aan.then(() => deactivateKeepAwake('luister')).catch(() => {})
  }, [])
  return null
}

export function Luister({ onStop }: { onStop: () => void }) {
  const s = useStore(ouderStand)
  const { kamer, horen, camera } = useStore(keuzes)
  const { top, bottom } = useSafeAreaInsets()
  const net = useNetworkState()
  const [nacht, setNacht] = useState(false)
  const open = useStore(bladOpen)
  const [nu, setNu] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNu(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const k = nacht ? donker : licht
  const weg = s.fase === 'weg'
  // Nog nooit contact: na twintig seconden is "even geduld" niet eerlijk meer
  const vergeefs = s.fase === 'zoekt' && nu - s.begonnen > 20_000
  // Zonder microfoon is "Rustig" niet waar: je weet dan niets over de baby
  const doof = s.fase === 'aan' && !s.mic
  const stand = weg || vergeefs || doof ? 'weg' : s.geluid ? 'geluid' : 'rustig'
  const kop = weg || vergeefs ? (s.uitgezet ? 'Uitgezet' : 'Geen\ncontact') : s.fase === 'zoekt' ? 'Zoeken' : doof ? 'Geen\ngeluid' : s.geluid ? 'Geluid' : 'Rustig'
  const sub = s.fase === 'zoekt' ? (vergeefs ? 'nog niet gevonden' : 'naar de babytelefoon') : doof ? 'microfoon werkt niet' : duur(nu - s.sinds)
  const via = net.type === NetworkStateType.WIFI ? 'via wifi' : net.type === NetworkStateType.CELLULAR ? 'via mobiel' : ''
  const accuLaag = s.accu < 20 && !s.laadt
  const stil = s.gedempt || horen === 'uit'
  const kijkt = s.kijk && s.fase === 'aan' && camera !== 'uit'

  return (
    <ToneContext value={k}>
      <Screen
        ground={k.ground}
        bar={
          <>
            {s.fase === 'aan' && horen !== 'uit' && <Pill style={smal} pale fill="transparent" label={s.gedempt ? 'Hoor' : 'Demp'} icon={s.gedempt ? 'luid' : 'demp'} onPress={() => demp(!s.gedempt)} />}
            {s.fase === 'aan' && camera !== 'uit' && <Pill style={smal} pale fill={s.kijk ? undefined : 'transparent'} label={s.kijk ? 'Sluit' : 'Kijk'} icon="oog" onPress={() => kijk(!s.kijk)} />}
            <Pill style={smal} label="Stop" icon="stop" onPress={onStop} />
          </>
        }
        sheets={<Instellingen open={open} onClose={() => bladOpen.set(false)} />}
      >
        {nacht && <HoudWakker />}
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: top + 18, paddingBottom: aboveBar(bottom), paddingHorizontal: EDGE }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt size={20} weight={550} color={k.ink} numberOfLines={1}>
                {kamer}
              </Txt>
              {s.fase === 'aan' && (
                <View accessible accessibilityLabel={`Accu bij de baby ${s.accu} procent${s.laadt ? ', aan de lader' : ''}. Jij luistert ${via}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <Accu vol={s.accu} kleur={accuLaag ? k.danger : k.soft} />
                  <Txt size={15} color={accuLaag ? k.danger : k.soft}>{`${s.accu}%`}</Txt>
                  <Txt size={15} color={k.soft}>
                    {via}
                  </Txt>
                </View>
              )}
            </View>
            <Round label={nacht ? 'Licht scherm' : 'Donker scherm'} icon={nacht ? 'zon' : 'maan'} size={22} box={48} fill={k.pale} onPress={() => setNacht(!nacht)} />
            <Round label="Instellingen" icon="schuif" size={22} box={48} fill={k.pale} onPress={() => bladOpen.set(true)} />
          </View>

          {kijkt ? (
            <View style={{ flex: 1, marginTop: 18, marginBottom: 12 }}>
              <Kijkgat s={s} kop={kop} sub={sub} lampKan={camera === 'voor'} k={k} />
            </View>
          ) : (
            <View style={{ flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center' }}>
              <Schijf kop={kop} sub={sub} stand={stand} niveau={s.niveau} k={k} />
            </View>
          )}

          {s.fase === 'aan' && (
            <View style={{ gap: 12 }}>
              {!s.mic && <Let tekst="De microfoon bij de baby geeft niets door. Ga even kijken en zet de babyfoon daar uit en weer aan." k={k} />}
              {!s.mic && !s.alarmStil && <Pill label="Zet het alarm stil" pale wide onPress={alarmStil} />}
              {accuLaag && <Let tekst={`De telefoon bij de baby heeft nog ${s.accu}%. Leg hem aan de lader.`} k={k} />}
              {stil && !kijkt && (
                <Txt size={15} color={k.soft} style={{ textAlign: 'center' }}>
                  {horen === 'uit' ? 'Je telefoon trilt bij geluid' : 'Gedempt, bij geluid trilt je telefoon nog wel'}
                </Txt>
              )}
              <Verloop minuten={s.minuten} keren={s.keren} laatst={s.laatst} geluid={s.geluid} begonnen={s.begonnen} nu={nu} k={k} />
            </View>
          )}
          {(weg || vergeefs) && (
            <View accessibilityLiveRegion="assertive" style={{ borderRadius: radius.group, padding: 20, gap: 8, backgroundColor: k.card, boxShadow: k.cardShadow }}>
              <Txt size={19} weight={550} color={k.ink}>
                Je hoort de baby nu niet
              </Txt>
              <Txt size={16} color={k.soft}>
                {s.uitgezet
                  ? 'De babyfoon is op de telefoon bij de baby uitgezet. Zet hem daar weer aan.'
                  : vergeefs
                    ? 'Kies op de andere telefoon "Bij de baby". Staat hij daar al aan, kijk dan of beide telefoons internet hebben.'
                    : 'Ga even kijken. Staat de andere telefoon nog aan, en heeft hij internet? Ik blijf contact zoeken.'}
              </Txt>
              {weg && !s.alarmStil && <Pill label="Zet het alarm stil" pale wide style={{ marginTop: 8 }} onPress={alarmStil} />}
            </View>
          )}
        </ScrollView>
      </Screen>
    </ToneContext>
  )
}

/** Drie knoppen met tekst passen anders niet op een telefoon van 360 breed. */
const smal = { paddingHorizontal: 6, gap: 7 }

const Let = ({ tekst, k }: { tekst: string; k: Kleuren }) => (
  <View accessibilityLiveRegion="polite" style={{ borderRadius: radius.group, paddingVertical: 14, paddingHorizontal: 20, backgroundColor: k.dangerPale }}>
    <Txt size={16} weight={500} color={k.danger}>
      {tekst}
    </Txt>
  </View>
)
