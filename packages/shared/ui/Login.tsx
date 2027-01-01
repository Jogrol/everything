import * as Clipboard from 'expo-clipboard'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef, useState } from 'react'
import { Linking, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isOffline } from '../lib/platform'
import { readOpened, readPasted, type LoginInput } from '../lib/loginLink'
import { finishLogin, forgetLogin, loadHousehold, pendingLogin, sendLogin, signOut, useSession } from '../lib/session'
import { shared } from '../lib/supabase'
import { Pill } from './Buttons'
import { Field } from './Field'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { LoginApps } from './SignOut'
import { Title, Txt } from './Text'
import { color, EDGE, radius, shadow } from './theme'

export interface LoginLook {
  name: string
  /** Adres waarmee de link uit de mail deze app opent. */
  returnTo: string
  ground: string
  icon: IconName
  /** Kleur van het app-icoon en de tekening daarop. */
  fill: string
  mark: string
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

  const alert = !!error && (
    <Txt weight={550} color={color.danger} accessibilityRole="alert">
      {error}
    </Txt>
  )

  function again() {
    forgetLogin()
    setPasted('')
    setError('')
    setStep('email')
  }
  /** Staat er nog niets in het veld, dan komt de link van het klembord. */
  const enter = async () => paste(pasted.trim() || (await Clipboard.getStringAsync()))

  return (
    <View style={{ flex: 1, backgroundColor: look.ground }}>
      <StatusBar style="dark" />
      <KeyboardAwareScrollView
        bottomOffset={100}
        contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: insets.top + 60, paddingBottom: insets.bottom + 30 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: 104, height: 98, borderRadius: radius.group, alignItems: 'center', justifyContent: 'center', backgroundColor: look.fill }}>
          <Icon name={look.icon} size={48} color={look.mark} />
        </View>
        <Title size={44} style={{ marginHorizontal: 4, marginTop: 36, marginBottom: 26 }}>
          {look.name}
        </Title>

        <View style={{ paddingTop: 22, paddingHorizontal: 18, paddingBottom: 24, gap: 17, borderRadius: radius.card, backgroundColor: color.white, boxShadow: shadow.card }}>
          {userId ? (
            <>
              <Txt>{failed ? 'Je gegevens konden niet worden geladen.' : 'Je hoort nog niet bij een huishouden. Regel dat eerst in de Thuis-app.'}</Txt>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pill pale label="Uitloggen" onPress={signOut} />
                <Pill label="Opnieuw" onPress={loadHousehold} />
              </View>
            </>
          ) : step === 'email' ? (
            <>
              <Txt>Log in met je e-mailadres van Thuis. Je krijgt een mail met een link.</Txt>
              <Field
                label="E-mailadres"
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={send}
                placeholder="naam@voorbeeld.nl"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                style={{ backgroundColor: color.field, boxShadow: 'none' }}
              />
              {alert}
              <View style={{ flexDirection: 'row' }}>
                <Pill label={busy ? 'Bezig…' : 'Stuur de link'} disabled={busy || !email.trim()} onPress={send} />
              </View>
            </>
          ) : (
            <>
              <Title size={36}>Kijk in je mail</Title>
              <Txt>
                Tik op de link in de mail aan <Txt weight={650}>{pendingLogin() ?? email.trim()}</Txt>. De app opent dan vanzelf.
              </Txt>
              <Field
                label="Opent de link niet? Plak hem hier"
                value={pasted}
                onChangeText={setPasted}
                onSubmitEditing={enter}
                placeholder="https://"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                style={{ backgroundColor: color.field, boxShadow: 'none' }}
              />
              {alert}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pill pale label="Opnieuw" onPress={again} />
                <Pill label={busy ? 'Bezig…' : pasted.trim() ? 'Log in' : 'Plak link'} disabled={busy} onPress={enter} />
              </View>
            </>
          )}
          {!!userId && alert}
        </View>
        {!userId && !!shared && (
          <View style={{ marginTop: 30, marginHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <LoginApps />
            <Txt size={15} color={color.soft} style={{ flex: 1, lineHeight: 20 }}>
              Je logt in voor al deze apps.
            </Txt>
          </View>
        )}
      </KeyboardAwareScrollView>
    </View>
  )
}
