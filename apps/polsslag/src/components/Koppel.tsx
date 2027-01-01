import { createStore, useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Pill, Quiet } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { ToastHost } from '@mini/shared/ui/ToastHost'
import { StatusBar } from 'expo-status-bar'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import { GarminFout, SLEUTELPAGINA } from '../garmin/bron'
import { useStand } from '../garmin/opslag'
import { koppel } from '../garmin/sync'

/** Na de eerste keer koppelen blijf je even kijken hoe je jaren binnenkomen. */
export const welkom = createStore(false)

const UITLEG: Record<string, string> = {
  sleutel: 'Garmin neemt deze sleutel niet aan. Kijk of je hem helemaal hebt gekopieerd.',
  offline: 'Garmin is niet bereikbaar. Heb je internet?',
  druk: 'Garmin vraagt om even te wachten. Probeer het over een paar minuten weer.',
  garmin: 'Er ging iets mis bij Garmin. Probeer het zo nog eens.',
}
const ROND = 2 * Math.PI * 88

export function Koppel({ klaar }: { klaar?: () => void }) {
  const insets = useSafeAreaInsets()
  const { oud } = useStand()
  const binnen = useStore(welkom)
  const [sleutel, zetSleutel] = useState('')
  const [bezig, zetBezig] = useState(false)
  const [fout, zetFout] = useState('')

  async function doe() {
    if (bezig || !sleutel.trim()) return
    zetBezig(true)
    zetFout('')
    try {
      if (!klaar) welkom.set(true)
      await koppel(sleutel)
      klaar?.()
    } catch (e) {
      welkom.set(false)
      zetFout(UITLEG[e instanceof GarminFout ? e.soort : 'garmin']!)
    } finally {
      zetBezig(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.polsslagGrond }}>
      <StatusBar style="dark" />
      <KeyboardAwareScrollView bottomOffset={150} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: insets.top + 44, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <Svg width={260} height={306} viewBox="0 0 280 330" fill="none">
            <Path d="M88 70 98 0h84l10 70M88 260l10 70h84l10-70" fill={color.soft} />
            <Circle cx={140} cy={165} r={122} fill={color.ink} />
            <Circle cx={140} cy={165} r={100} fill={color.polsslagGrond} />
            {binnen ? (
              <>
                <Circle cx={140} cy={165} r={88} stroke={color.polsslagPale} strokeWidth={9} />
                <Circle cx={140} cy={165} r={88} stroke={color.polsslag} strokeWidth={9} strokeLinecap="round" strokeDasharray={[Math.max(0.01, oud?.klaar ? 1 : (oud?.deel ?? 0)) * ROND, ROND]} transform="rotate(-90 140 165)" />
              </>
            ) : (
              <>
                <Circle cx={112} cy={165} r={26} stroke={color.polsslag} strokeWidth={9} />
                <Path d="M138 165h58v20M172 165v15" stroke={color.polsslag} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
          </Svg>
          {binnen && (
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' }}>
              <Title accessibilityRole="text" accessibilityLiveRegion="polite" size={48} maxFontSizeMultiplier={1}>
                {oud?.jaar ?? new Date().getFullYear()}
              </Title>
            </View>
          )}
        </View>
        <View>
          <Title size={42}>{binnen ? (oud?.klaar ? 'Je geschiedenis is binnen' : 'Je geschiedenis komt binnen') : klaar ? 'Nieuwe sleutel' : 'Koppel Garmin'}</Title>
          <Txt size={18} color={color.soft} style={{ marginTop: 14, marginBottom: 20, lineHeight: 25 }}>
            {binnen ? 'Dit loopt door terwijl je de app gebruikt.' : 'Maak een persoonlijke sleutel in je Garmin-account en plak hem hier. Hij blijft versleuteld op deze telefoon.'}
          </Txt>
          {binnen ? (
            <Pill wide label="Naar vandaag" onPress={() => welkom.set(false)} />
          ) : (
            <View style={{ gap: 12 }}>
              <Field value={sleutel} onChangeText={zetSleutel} onSubmitEditing={doe} accessibilityLabel="Garmin-sleutel" placeholder="Plak je sleutel" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" returnKeyType="done" style={{ minHeight: 60 }} />
              {!!fout && (
                <Txt weight={550} color={color.danger} accessibilityRole="alert">
                  {fout}
                </Txt>
              )}
              <Pill wide label={bezig ? 'Bezig…' : 'Koppel'} disabled={bezig || !sleutel.trim()} onPress={doe} />
              <Quiet label="Maak een sleutel bij Garmin" icon="link" onPress={() => void WebBrowser.openBrowserAsync(SLEUTELPAGINA).catch(() => toast('De pagina van Garmin ging niet open.'))} style={{ alignSelf: 'center' }} />
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>
      <ToastHost atTop />
    </View>
  )
}
