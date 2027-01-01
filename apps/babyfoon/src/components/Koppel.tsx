import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Bump, Tap } from '@mini/shared/ui/motion'
import { Screen } from '@mini/shared/ui/Screen'
import { font, Title, Txt } from '@mini/shared/ui/Text'
import { color, radius } from '@mini/shared/ui/theme'
import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { licht } from '../kleuren'
import { nieuwGeheim } from '../lijn/geheim'
import { koppelMet, wachtOpKoppeling, type KoppelFout } from '../lijn/koppelen'

function Vel({ kop, uitleg, onTerug, children }: { kop: string; uitleg: string; onTerug: () => void; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets()
  return (
    <Screen ground={licht.ground}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: top + 16, paddingBottom: bottom + 24, paddingHorizontal: 22 }}>
        <Round label="Terug" icon="terug" size={22} box={48} fill={licht.pale} style={{ marginLeft: -6 }} onPress={onTerug} />
        <Title size={38} style={{ marginTop: 24 }}>
          {kop}
        </Title>
        <Txt color={licht.soft} style={{ marginTop: 12, marginBottom: 32 }}>
          {uitleg}
        </Txt>
        {children}
      </ScrollView>
    </Screen>
  )
}

/** Op de telefoon bij de baby. */
export function ToonCode({ onKlaar, onTerug }: { onKlaar: (geheim: string) => void; onTerug: () => void }) {
  const [code, setCode] = useState<string | null>('')
  const [ronde, setRonde] = useState(0)
  useEffect(() => {
    const geheim = nieuwGeheim()
    return wachtOpKoppeling(geheim, setCode, () => onKlaar(geheim))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ronde])

  return (
    <Vel kop={'Koppel je\neigen telefoon'} uitleg={'Open Babyfoon op de telefoon die je bij je houdt, kies "Bij mij" en typ deze code.'} onTerug={onTerug}>
      <View style={{ height: 200, borderRadius: radius.card, backgroundColor: color.babyfoon, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
        {code === null ? (
          <Txt color={color.white} style={{ textAlign: 'center' }}>
            De code is te vaak verkeerd getypt.
          </Txt>
        ) : (
          <Text accessibilityLabel={code.split('').join(' ')} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: font(500), fontSize: 74, color: color.white, fontVariant: ['tabular-nums'] }}>
            {`${code.slice(0, 3)}\u00a0${code.slice(3)}`}
          </Text>
        )}
      </View>
      {code === null && <Pill wide label="Maak een nieuwe code" style={{ marginTop: 16 }} onPress={() => setRonde(ronde + 1)} />}
      <View style={{ flex: 1, minHeight: 24 }} />
      <Txt size={16} color={licht.soft}>
        Beide telefoons hebben internet nodig, via wifi of mobiel. Koppelen hoeft maar één keer.
      </Txt>
    </Vel>
  )
}

const FOUT: Record<KoppelFout, string> = {
  code: 'Die code klopt niet. Op de andere telefoon staat nu een nieuwe.',
  'geen antwoord': 'Geen antwoord. Staat de code nog op de andere telefoon, en hebben ze allebei internet?',
}

/** Op de telefoon van de ouder. */
export function TypCode({ onKlaar, onTerug }: { onKlaar: (geheim: string) => void; onTerug: () => void }) {
  const [code, setCode] = useState('')
  const [fout, setFout] = useState<KoppelFout | null>(null)
  const bezig = code.length === 6
  useEffect(() => {
    if (code.length !== 6) return
    return koppelMet(code, onKlaar, (f) => {
      setFout(f)
      setCode('')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])
  const typ = (c: string) => {
    setFout(null)
    setCode((nu) => (nu.length < 6 ? nu + c : nu))
  }

  return (
    <Vel kop="Typ de code" uitleg="Hij staat op de telefoon bij de baby." onTerug={onTerug}>
      <View accessible accessibilityLabel={`${code.length} van 6 cijfers ingevuld`} style={{ flexDirection: 'row', gap: 8 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ flex: 1, height: 76, borderRadius: radius.field, backgroundColor: color.white, borderWidth: i === code.length ? 2 : 1, borderColor: i === code.length ? color.babyfoon : color.edge, alignItems: 'center', justifyContent: 'center' }}>
            <Bump of={code[i]}>
              <Txt size={36} weight={500} style={{ lineHeight: 42 }}>
                {code[i] ?? ''}
              </Txt>
            </Bump>
          </View>
        ))}
      </View>
      <View accessibilityLiveRegion="polite" style={{ minHeight: 66, paddingTop: 16 }}>
        {bezig ? <ActivityIndicator color={color.babyfoon} accessibilityLabel="Bezig met koppelen" /> : fout && <Txt size={16} color={color.danger}>{FOUT[fout]}</Txt>}
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 10 }}>
        {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', 'wis']].map((rij) => (
          <View key={rij.join()} style={{ flexDirection: 'row', gap: 10 }}>
            {rij.map((c) =>
              c === '' ? (
                <View key="leeg" style={{ flex: 1 }} />
              ) : (
                <Tap
                  key={c}
                  to={0.93}
                  accessibilityRole="button"
                  accessibilityLabel={c === 'wis' ? 'Wis laatste cijfer' : c}
                  disabled={bezig}
                  onPress={() => (c === 'wis' ? setCode((nu) => nu.slice(0, -1)) : typ(c))}
                  style={[{ flex: 1, height: 64, borderRadius: radius.group, alignItems: 'center', justifyContent: 'center' }, c !== 'wis' && { backgroundColor: color.white, boxShadow: '0 0 0 0.5px #17191B12' }]}
                >
                  {c === 'wis' ? <Icon name="wis" size={27} /> : <Txt size={26} weight={500}>{c}</Txt>}
                </Tap>
              ),
            )}
          </View>
        ))}
      </View>
    </Vel>
  )
}
