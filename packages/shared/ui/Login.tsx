import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isOffline } from '../lib/platform'
import { loadHousehold, sendCode, signOut, useSession, verifyCode } from '../lib/session'
import { Pill, Quiet } from './Buttons'
import { Field } from './Field'
import { Title, Txt } from './Text'
import { color, radius } from './theme'

export interface LoginLook {
  name: string
  ground: string
  card: string
  ink: string
}

const LAST = 'thuis:last-email'

export function Login({ look }: { look: LoginLook }) {
  const { userId, failed } = useSession()
  const insets = useSafeAreaInsets()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState(() => localStorage.getItem(LAST) ?? '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function attempt(work: () => Promise<void>, explain: (e: { code?: string; status?: number }) => string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (e) {
      setError(isOffline(e) ? 'Je bent offline.' : explain(e as { code?: string; status?: number }))
    } finally {
      setBusy(false)
    }
  }

  const send = () =>
    attempt(
      async () => {
        await sendCode(email.trim())
        localStorage.setItem(LAST, email.trim())
        setCode('')
        setStep('code')
      },
      (e) =>
        e.status === 429
          ? 'Wacht even en probeer het dan opnieuw.'
          : e.code === 'otp_disabled' || e.code === 'user_not_found'
            ? 'Dit e-mailadres is niet bekend in Thuis.'
            : 'De code kon niet worden verstuurd.',
    )
  const verify = () => attempt(() => verifyCode(email.trim(), code.trim()), () => 'Die code klopt niet of is verlopen.')

  const text = (s: string) => (
    <Txt size={18} color={look.ink} style={{ marginTop: 14, marginBottom: 16 }}>
      {s}
    </Txt>
  )

  return (
    <View style={{ flex: 1, padding: 14, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 14, backgroundColor: look.ground }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, borderRadius: radius.card, overflow: 'hidden', backgroundColor: look.card }}>
        <KeyboardAwareScrollView bottomOffset={90} contentContainerStyle={{ padding: 24, paddingTop: 66, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Title size={44} color={look.ink}>
            {look.name}
          </Title>

          {userId ? (
            <>
              {text(failed ? 'Je gegevens konden niet worden geladen.' : 'Je hoort nog niet bij een huishouden. Regel dat eerst in de Thuis-app.')}
              <Pill label="Probeer opnieuw" onPress={loadHousehold} />
              <Quiet label="Uitloggen" ink={look.ink} onPress={signOut} />
            </>
          ) : step === 'email' ? (
            <>
              {text('Log in met het e-mailadres dat je in Thuis gebruikt. Dat hoeft in deze app maar één keer.')}
              <Field
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={send}
                placeholder="E-mailadres"
                accessibilityLabel="E-mailadres"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                style={{ backgroundColor: color.white }}
              />
              <Pill label={busy ? 'Bezig…' : 'Stuur code'} disabled={busy || !email.trim()} onPress={send} />
            </>
          ) : (
            <>
              {text(`We hebben een code gestuurd naar ${email.trim()}.`)}
              <Field
                value={code}
                onChangeText={setCode}
                onSubmitEditing={verify}
                placeholder="Code"
                accessibilityLabel="Inlogcode"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                autoFocus
                maxLength={10}
                style={{ backgroundColor: color.white, fontSize: 26, letterSpacing: 6 }}
              />
              <Pill label={busy ? 'Bezig…' : 'Log in'} disabled={busy || code.trim().length < 6} onPress={verify} />
              <Quiet label="Ander e-mailadres" ink={look.ink} onPress={() => setStep('email')} />
            </>
          )}

          {!!error && (
            <View accessibilityRole="alert" style={{ marginTop: 6, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 24, backgroundColor: color.white }}>
              <Txt weight={500} color={color.danger}>
                {error}
              </Txt>
            </View>
          )}
        </KeyboardAwareScrollView>
      </View>
    </View>
  )
}
