import * as Clipboard from 'expo-clipboard'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef, useState } from 'react'
import { Linking, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isOffline } from '../lib/platform'
import { readOpened, readPasted, type LoginInput } from '../lib/loginLink'
import { finishLogin, forgetLogin, loadHousehold, pendingLogin, sendLogin, signOut, useSession } from '../lib/session'
import { Pill, Quiet } from './Buttons'
import { Field } from './Field'
import { Title, Txt } from './Text'
import { color, radius } from './theme'

export interface LoginLook {
  name: string
  /** Adres waarmee de link uit de mail deze app opent. */
  returnTo: string
  ground: string
  card: string
  ink: string
}

const LAST = 'thuis:last-email'

export function Login({ look }: { look: LoginLook }) {
  const { userId, failed } = useSession()
  const insets = useSafeAreaInsets()
  const [step, setStep] = useState<'email' | 'mail'>(() => (pendingLogin() ? 'mail' : 'email'))
  const [email, setEmail] = useState(() => localStorage.getItem(LAST) ?? '')
  const [pasted, setPasted] = useState('')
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
        await sendLogin(email.trim(), look.returnTo)
        localStorage.setItem(LAST, email.trim())
        setPasted('')
        setStep('mail')
      },
      (e) =>
        e.status === 429
          ? 'Er zijn net te veel mails verstuurd. Wacht even, soms tot een uur, en probeer het dan opnieuw.'
          : e.code === 'otp_disabled' || e.code === 'user_not_found'
            ? 'Dit e-mailadres is niet bekend in Thuis.'
            : 'De mail kon niet worden verstuurd.',
    )
  const finish = (input: LoginInput) =>
    attempt(() => finishLogin(input), () => 'Die link is verlopen of al gebruikt. Vraag een nieuwe mail aan.')

  function paste(value: string) {
    const input = readPasted(value)
    if (input) finish(input)
    else setError('Dit is geen inloglink. Houd de link in de mail ingedrukt en kies kopiëren.')
  }

  // De link uit de mail opent deze app, ook als die intussen was afgesloten
  const opened = useRef(finish)
  opened.current = finish
  useEffect(() => {
    const open = (url: string | null | undefined) => {
      const input = url && pendingLogin() ? readOpened(url) : null
      if (input) opened.current(input)
    }
    Linking.getInitialURL().then(open)
    const sub = Linking.addEventListener('url', (e) => open(e.url))
    return () => sub.remove()
  }, [])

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
              <Pill label={busy ? 'Bezig…' : 'Stuur mail'} disabled={busy || !email.trim()} onPress={send} />
            </>
          ) : (
            <>
              {text(`We hebben een mail gestuurd naar ${pendingLogin() ?? email.trim()}. Tik op de link daarin, dan opent deze app.`)}
              {text('Opent de link iets anders? Houd hem in de mail ingedrukt, kopieer hem en plak hem hier. Een link werkt één keer.')}
              <Pill label={busy ? 'Bezig…' : 'Plak link uit de mail'} disabled={busy} onPress={async () => paste(await Clipboard.getStringAsync())} />
              <Field
                value={pasted}
                onChangeText={setPasted}
                onSubmitEditing={() => paste(pasted)}
                placeholder="Of vul een code in"
                accessibilityLabel="Code of link uit de mail"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                style={{ backgroundColor: color.white }}
              />
              <Quiet
                label="Nieuwe mail of ander adres"
                ink={look.ink}
                onPress={() => {
                  forgetLogin()
                  setError('')
                  setStep('email')
                }}
              />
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
