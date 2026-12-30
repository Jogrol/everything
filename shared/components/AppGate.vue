<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { initSession, useSession } from '../lib/session'
import ToastHost from './ToastHost.vue'

/** Laat de app pas zien als je bent ingelogd. Eén keer inloggen geldt voor alle mini apps. */
defineProps<{ name: string }>()

const { state, sendCode, verifyCode, signOut, retry } = useSession()
initSession()

const step = ref<'email' | 'code'>('email')
const email = ref(localStorage.getItem('thuis:last-email') ?? '')
const code = ref('')
const codeField = ref<HTMLInputElement>()
const busy = ref(false)
const error = ref('')

async function attempt(work: () => Promise<void>, explain: (e: { code?: string; status?: number }) => string) {
  busy.value = true
  error.value = ''
  try {
    await work()
  } catch (e) {
    error.value = navigator.onLine ? explain(e as { code?: string; status?: number }) : 'Je bent offline.'
  } finally {
    busy.value = false
  }
}

const send = () =>
  attempt(
    async () => {
      await sendCode(email.value.trim())
      localStorage.setItem('thuis:last-email', email.value.trim())
      step.value = 'code'
      await nextTick()
      codeField.value?.focus()
    },
    (e) =>
      e.status === 429
        ? 'Wacht even en probeer het dan opnieuw.'
        : e.code === 'otp_disabled' || e.code === 'user_not_found'
          ? 'Dit e-mailadres is niet bekend in Thuis.'
          : 'De code kon niet worden verstuurd.',
  )

const verify = () =>
  attempt(
    async () => {
      await verifyCode(email.value.trim(), code.value.trim())
      code.value = ''
      step.value = 'email'
    },
    () => 'Die code klopt niet of is verlopen.',
  )
</script>

<template>
  <slot v-if="state.userId && state.household" :key="state.household.id" />

  <main v-else-if="state.ready" class="screen gate">
    <div class="card scroll">
      <h1>{{ name }}</h1>

      <template v-if="state.userId">
        <p>{{ state.failed ? 'Je gegevens konden niet worden geladen.' : 'Je hoort nog niet bij een huishouden. Regel dat eerst in de Thuis-app.' }}</p>
        <button class="pill block" @click="retry">Probeer opnieuw</button>
        <button class="quiet" @click="signOut">Uitloggen</button>
      </template>

      <form v-else-if="step === 'email'" @submit.prevent="send">
        <p>Log in met het e-mailadres dat je in Thuis gebruikt. Dat hoeft maar één keer.</p>
        <input v-model="email" class="field" type="email" autocomplete="email" placeholder="E-mailadres" aria-label="E-mailadres" required />
        <button class="pill block" :disabled="busy || !email">{{ busy ? 'Bezig…' : 'Stuur code' }}</button>
      </form>

      <form v-else @submit.prevent="verify">
        <p>We hebben een code gestuurd naar {{ email }}.</p>
        <input
          ref="codeField"
          v-model="code"
          class="field code num"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="10"
          placeholder="Code"
          aria-label="Inlogcode"
          required
        />
        <button class="pill block" :disabled="busy || code.trim().length < 6">{{ busy ? 'Bezig…' : 'Log in' }}</button>
        <button type="button" class="quiet" @click="step = 'email'">Ander e-mailadres</button>
      </form>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </div>
  </main>
  <ToastHost />
</template>

<style scoped>
.gate {
  padding: calc(14px + var(--safe-top)) 14px calc(14px + var(--safe-bottom));
  background: var(--gate-ground);
}
.card {
  height: 100%;
  padding: 66px 24px 24px;
  border-radius: 34px;
  background: var(--gate-card);
  color: var(--gate-ink);
}
h1 {
  font-size: 44px;
}
p {
  margin: 14px 0 28px;
  font-size: 18px;
  overflow-wrap: anywhere;
}
form {
  display: grid;
  gap: 12px;
}
.field {
  background: #fff;
  color: var(--ink);
}
.code {
  font-size: 26px;
  letter-spacing: 0.25em;
}
.error {
  margin: 18px 0 0;
  padding: 14px 20px;
  border-radius: 24px;
  background: #fff;
}
</style>
