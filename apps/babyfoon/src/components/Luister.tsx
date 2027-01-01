import { useStore } from '@mini/shared/lib/store'
import { Pill } from '@mini/shared/ui/Buttons'
import { Screen } from '@mini/shared/ui/Screen'
import { Txt } from '@mini/shared/ui/Text'
import { aboveBar, EDGE } from '@mini/shared/ui/theme'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { NetworkStateType, useNetworkState } from 'expo-network'
import { useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { donker, licht } from '../kleuren'
import { duur } from '../lijn/geluid'
import { keuzes } from '../lijn/keuzes'
import { alarmStil, demp, kijk, ouderStand } from '../lijn/ouder'
import { Accu } from './Accu'
import { Instellingen } from './Instellingen'
import { Kijkgat } from './Kijkgat'
import { BalkKnop, RondeKnop } from './Knop'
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
  const [open, setOpen] = useState(false)
  const [nu, setNu] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNu(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const k = nacht ? donker : licht
  const weg = s.fase === 'weg'
  // Nog nooit contact: na twintig seconden is "even geduld" niet eerlijk meer
  const vergeefs = s.fase === 'zoekt' && nu - s.begonnen > 20_000
  const stand = weg || vergeefs ? 'weg' : s.geluid ? 'geluid' : 'rustig'
  const kop = weg || vergeefs ? (s.uitgezet ? 'Uitgezet' : 'Geen\ncontact') : s.fase === 'zoekt' ? 'Zoeken' : s.geluid ? 'Geluid' : 'Rustig'
  const sub = s.fase === 'zoekt' ? (vergeefs ? 'nog niet gevonden' : 'naar de babytelefoon') : duur(nu - s.sinds)
  const via = net.type === NetworkStateType.WIFI ? 'via wifi' : net.type === NetworkStateType.CELLULAR ? 'via mobiel' : ''
  const accuLaag = s.accu < 20 && !s.laadt
  const stil = s.gedempt || horen === 'uit'
  const kijkt = s.kijk && s.fase === 'aan' && camera !== 'uit'

  return (
    <Screen
      ground={k.grond}
      dark={nacht ? k.balk : undefined}
      bar={
        <>
          {s.fase === 'aan' && horen !== 'uit' && <BalkKnop label={s.gedempt ? 'Hoor' : 'Demp'} icon={s.gedempt ? 'luid' : 'demp'} inkt={k.inkt} onPress={() => demp(!s.gedempt)} />}
          {s.fase === 'aan' && camera !== 'uit' && <BalkKnop label={s.kijk ? 'Sluit' : 'Kijk'} icon="oog" inkt={k.inkt} vlak={s.kijk ? k.knop : 'transparent'} onPress={() => kijk(!s.kijk)} />}
          <BalkKnop label="Stop" icon="stop" inkt={k.vastInkt} vlak={k.vast} onPress={onStop} />
        </>
      }
      sheets={<Instellingen open={open} onClose={() => setOpen(false)} />}
    >
      {nacht && <HoudWakker />}
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: top + 18, paddingBottom: aboveBar(bottom), paddingHorizontal: EDGE }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={20} weight={550} color={k.inkt} numberOfLines={1}>
              {kamer}
            </Txt>
            {s.fase === 'aan' && (
              <View accessible accessibilityLabel={`Accu bij de baby ${s.accu} procent${s.laadt ? ', aan de lader' : ''}. Jij luistert ${via}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Accu vol={s.accu} kleur={accuLaag ? k.let : k.grijs} />
                <Txt size={15} color={accuLaag ? k.let : k.grijs}>{`${s.accu}%`}</Txt>
                <Txt size={15} color={k.grijs}>
                  {via}
                </Txt>
              </View>
            )}
          </View>
          <RondeKnop label={nacht ? 'Licht scherm' : 'Donker scherm'} icon={nacht ? 'zon' : 'maan'} inkt={k.inkt} vlak={k.knop} onPress={() => setNacht(!nacht)} />
          <RondeKnop label="Instellingen" icon="schuif" inkt={k.inkt} vlak={k.knop} onPress={() => setOpen(true)} />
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
            {!s.mic && <Let tekst="De microfoon bij de baby geeft niets door. Ga even kijken en zet de babyfoon daar uit en weer aan." />}
            {accuLaag && <Let tekst={`De telefoon bij de baby heeft nog ${s.accu}%. Leg hem aan de lader.`} />}
            {stil && !kijkt && (
              <Txt size={15} color={k.grijs} style={{ textAlign: 'center' }}>
                {horen === 'uit' ? 'Je telefoon trilt bij geluid' : 'Gedempt, bij geluid trilt je telefoon nog wel'}
              </Txt>
            )}
            <Verloop minuten={s.minuten} keren={s.keren} laatst={s.laatst} geluid={s.geluid} begonnen={s.begonnen} nu={nu} k={k} />
          </View>
        )}
        {(weg || vergeefs) && (
          <View accessibilityLiveRegion="assertive" style={{ borderRadius: 28, padding: 20, gap: 8, backgroundColor: k.kaart, boxShadow: `0 0 0 0.5px ${k.rand}` }}>
            <Txt size={19} weight={550} color={k.inkt}>
              Je hoort de baby nu niet
            </Txt>
            <Txt size={16} color={k.grijs}>
              {s.uitgezet
                ? 'De babyfoon is op de telefoon bij de baby uitgezet. Zet hem daar weer aan.'
                : vergeefs
                  ? 'Kies op de andere telefoon "Bij de baby". Staat hij daar al aan, kijk dan of beide telefoons internet hebben.'
                  : 'Ga even kijken. Staat de andere telefoon nog aan, en heeft hij internet? Ik blijf contact zoeken.'}
            </Txt>
            {weg && !s.alarmStil && <Pill label="Zet het alarm stil" pale fill={k.knop} style={{ flexGrow: 0, flexBasis: 52, height: 52, marginTop: 8 }} onPress={alarmStil} />}
          </View>
        )}
      </ScrollView>
    </Screen>
  )
}

const Let = ({ tekst }: { tekst: string }) => (
  <View accessibilityLiveRegion="polite" style={{ borderRadius: 24, paddingVertical: 14, paddingHorizontal: 20, backgroundColor: '#F7E9E5' }}>
    <Txt size={16} weight={500} color="#7E2A19">
      {tekst}
    </Txt>
  </View>
)
