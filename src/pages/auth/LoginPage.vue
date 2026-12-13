<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watchEffect } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { ApiError, apiOrigin } from '@/lib/axiosClient'
import { fetchAuthOptions } from '@/services/authService'
import { ACCOUNT_STATUS_ROUTE, ONBOARDING_ROUTE, isSafeInternalRedirect } from '@/lib/authDestination'
import type { TwoFactorChallenge } from '@/types/auth'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import PasswordInput from '@/components/auth/PasswordInput.vue'
import AuthFormActions from '@/components/auth/AuthFormActions.vue'
import SocialAuth from '@/components/auth/SocialAuth.vue'

/**
 * Sign-in, rendered inside the shared AuthLayout.
 *
 * Everything below the surface is the original authentication contract. Errors
 * are still classified before display: 401/422 means "your credentials", 429
 * means "slow down", a transport failure means "we never reached the server".
 * Server field errors stay bound to the input they belong to.
 */

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { store: auth } = useAuth()
const { setHeader } = useAuthPageHeader()

const email = ref('')
const password = ref('')
const remember = ref(true)
const submitting = ref(false)

/** Non-null while the account still owes its second factor. */
const challenge = ref<TwoFactorChallenge | null>(null)
const code = ref('')
const recoveryCode = ref('')
const recoveryMode = ref(false)
let pendingRemember = true

const fieldErrors = ref<Record<string, string>>({})
const formError = ref<string | null>(null)

/** Public capabilities, loaded once before the form is interactive. */
const googleWebEnabled = ref(false)

const expired = computed(() => route.query.reason === 'expired')
const loading = computed(() => auth.loading || submitting.value)

/**
 * The OAuth callback reports a stable reason code in `?error=`. Translate the
 * ones a person can act on; anything else is a generic provider failure.
 */
const googleError = computed(() => {
  const code = typeof route.query.error === 'string' ? route.query.error : ''

  switch (code) {
    case '':
      return null
    case 'google_sign_in_not_configured':
    case 'not_configured':
      return t('auth.googleUnavailable')
    case 'access_denied':
      return t('auth.googleCancelled')
    case 'account_suspended':
      return t('auth.accountSuspended')
    case 'google_account_already_linked':
      return t('auth.googleAlreadyLinked')
    case 'google_account_unverified':
      return t('auth.googleUnverifiedAccount')
    default:
      return t('auth.googleFailed')
  }
})

onMounted(async () => {
  // A Google sign-in that still owes its second factor leaves the challenge
  // here rather than in the URL, so the token never enters browser history.
  const stored = sessionStorage.getItem('dukavo.google.challenge')
  if (stored) {
    sessionStorage.removeItem('dukavo.google.challenge')
    try {
      challenge.value = JSON.parse(stored) as TwoFactorChallenge
    } catch {
      // A malformed hand-off is ignored; the password form is still available.
    }
  }

  try {
    const options = await fetchAuthOptions()
    googleWebEnabled.value = options.google.enabled && options.google.web_enabled
  } catch {
    // An unavailable capability endpoint only hides the optional provider; the
    // password form remains fully usable.
    googleWebEnabled.value = false
  }
})

/**
 * Start the server-owned Google flow.
 *
 * The browser leaves the SPA entirely; the callback returns to
 * `/auth/google/callback` with a one-time ticket. The requested redirect is
 * re-validated server-side before it is stored against the OAuth state.
 */
function chooseGoogle(): void {
  const requested = route.query.redirect
  const redirect = isSafeInternalRedirect(requested) ? requested : '/'
  window.location.assign(
    `${apiOrigin}/api/v1/auth/google/redirect?redirect=${encodeURIComponent(redirect)}`,
  )
}

watchEffect(() => {
  setHeader({
    eyebrow: challenge.value ? t('auth.twoFactorEyebrow') : t('auth.loginEyebrow'),
    title: challenge.value ? t('auth.twoFactorTitle') : t('auth.welcomeBack'),
    subtitle: challenge.value ? t('auth.twoFactorSubtitle') : t('auth.signInSubtitle'),
  })
})

type Field = 'email' | 'password' | 'code' | 'recovery_code'

function messageFor(field: Field): string | null {
  const value =
    field === 'email'
      ? email.value
      : field === 'password'
        ? password.value
        : field === 'code'
          ? code.value
          : recoveryCode.value

  if (!value.trim()) return t('validation.required')
  if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return t('validation.email')
  return null
}

function onBlur(field: Field): void {
  const message = messageFor(field)
  if (message) fieldErrors.value[field] = message
  else delete fieldErrors.value[field]
}

async function focusFirstError(): Promise<void> {
  await nextTick()
  document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

function validate(): boolean {
  const errors: Record<string, string> = {}
  for (const field of ['email', 'password'] as const) {
    const message = messageFor(field)
    if (message) errors[field] = message
  }

  fieldErrors.value = errors
  if (Object.keys(errors).length) void focusFirstError()
  return Object.keys(errors).length === 0
}

function describe(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.isNetworkError) return t('auth.networkError')
    if (error.status === 401 || error.status === 422) return t('auth.invalidCredentials')
    if (error.status === 429) return t('auth.rateLimited')
    if (error.fields) {
      const first = Object.values(error.fields)[0]?.[0]
      if (first) return first
    }
    return error.message || t('auth.unexpectedError')
  }
  return t('auth.unexpectedError')
}

/** Land on the requested protected page, the first-login confirmation, or home. */
async function finishLogin(): Promise<void> {
  if (auth.needsOnboarding && auth.homeDestination.name !== ONBOARDING_ROUTE) {
    await router.replace({ name: 'onboarding.preferences' })
    return
  }

  // Honour a protected page the visitor originally asked for, but never a
  // public marketing page: that is how an authenticated merchant used to end
  // up back on sign-up or marketing copy instead of their workspace.
  const requested = route.query.redirect
  let destination: RouteLocationRaw = auth.homeDestination

  if (isSafeInternalRedirect(requested)) {
    const resolved = router.resolve(requested)
    const isProtectedAppRoute =
      resolved.matched.some((record) => record.meta.requiresAuth) && !resolved.meta.guest

    if (isProtectedAppRoute) destination = requested
  }

  await router.replace(destination)
}

async function submit(): Promise<void> {
  if (submitting.value) return
  formError.value = null
  if (!validate()) return

  submitting.value = true
  try {
    const pending = await auth.login(email.value.trim(), password.value, remember.value)

    // A protected account has not signed in yet: the server returned a
    // short-lived challenge instead of a token, and only the code exchange
    // creates a session.
    if (pending) {
      challenge.value = pending
      pendingRemember = remember.value
      password.value = ''
      return
    }

    await finishLogin()
  } catch (error) {
    if (error instanceof ApiError && error.status === 403 && error.code === 'account_suspended') {
      await router.replace({ name: ACCOUNT_STATUS_ROUTE, query: { status: 'suspended' } })
      return
    }

    formError.value = describe(error)
    password.value = ''
  } finally {
    submitting.value = false
  }
}

async function submitChallenge(): Promise<void> {
  if (!challenge.value || submitting.value) return

  submitting.value = true
  formError.value = null
  fieldErrors.value = {}

  const value = (recoveryMode.value ? recoveryCode.value : code.value).trim()

  if (!value) {
    fieldErrors.value = recoveryMode.value
      ? { recovery_code: t('validation.required') }
      : { code: t('validation.required') }
    await focusFirstError()
    submitting.value = false
    return
  }

  try {
    await auth.completeTwoFactor(
      challenge.value.challenge_token,
      recoveryMode.value ? { recoveryCode: value } : { code: value.replace(/\s+/g, '') },
      pendingRemember,
    )

    await finishLogin()
  } catch (error) {
    // An expired or locked challenge cannot be retried; send the person back to
    // the password step rather than letting them type codes forever.
    if (error instanceof ApiError && error.isValidation && error.fields?.challenge_token?.[0]) {
      challenge.value = null
      code.value = ''
      recoveryCode.value = ''
      formError.value = error.fields.challenge_token[0]
      return
    }

    if (error instanceof ApiError && error.isValidation && error.fields) {
      for (const [field, messages] of Object.entries(error.fields)) {
        if (messages[0]) fieldErrors.value[field] = messages[0]
      }
      code.value = ''
      recoveryCode.value = ''
      return
    }

    formError.value = describe(error)
    code.value = ''
    recoveryCode.value = ''
  } finally {
    submitting.value = false
  }
}

function switchFactorMethod(): void {
  recoveryMode.value = !recoveryMode.value
  fieldErrors.value = {}
  formError.value = null
}

function backToPassword(): void {
  challenge.value = null
  code.value = ''
  recoveryCode.value = ''
  recoveryMode.value = false
  fieldErrors.value = {}
}
</script>

<template>
  <div class="space-y-5">
    <!-- Google is offered only when the server says the provider is live. -->
    <SocialAuth v-if="!challenge" :enabled="googleWebEnabled" @choose="chooseGoogle" />

    <!-- Reserves its height so a rejected sign-in never moves the fields. -->
    <div class="min-h-12">
      <BaseAlert v-if="googleError && !challenge" tone="danger" class="w-full" role="alert">
        {{ googleError }}
      </BaseAlert>
      <BaseAlert v-else-if="formError" tone="danger" class="w-full" role="alert">
        {{ formError }}
      </BaseAlert>
      <BaseAlert v-else-if="expired && !challenge" tone="warning" class="w-full">
        {{ t('auth.sessionExpired') }}
      </BaseAlert>
      <p v-else class="flex items-center gap-2 text-small text-muted">
        <ShieldCheck class="size-4 shrink-0 text-brand-ink" aria-hidden="true" />
        {{ t('auth.loginSecure') }}
      </p>
    </div>

    <form v-if="challenge" id="challenge-form" class="space-y-5" novalidate @submit.prevent="submitChallenge">
      <p class="text-sm leading-6 text-muted">{{ t('auth.twoFactorPrompt') }}</p>

      <BaseInput
        v-if="!recoveryMode"
        v-model="code"
        name="code"
        autocomplete="one-time-code"
        inputmode="numeric"
        field-dir="ltr"
        :label="t('auth.twoFactorCode')"
        :placeholder="t('auth.twoFactorCodePlaceholder')"
        :error="fieldErrors.code"
        :success="!!code && !fieldErrors.code"
        reserve-message
        auth
        required
        @blur="onBlur('code')"
      />

      <BaseInput
        v-else
        v-model="recoveryCode"
        name="recovery_code"
        autocomplete="one-time-code"
        :label="t('auth.twoFactorRecoveryCode')"
        :hint="t('auth.twoFactorRecoveryHint')"
        :error="fieldErrors.recovery_code"
        reserve-message
        auth
        required
        @blur="onBlur('recovery_code')"
      />

      <div class="flex flex-wrap items-center justify-between gap-3">
        <BaseButton type="button" variant="link" @click="switchFactorMethod">
          {{ recoveryMode ? t('auth.twoFactorUseCode') : t('auth.twoFactorUseRecovery') }}
        </BaseButton>
        <BaseButton type="button" variant="link" @click="backToPassword">
          {{ t('auth.backToSignIn') }}
        </BaseButton>
      </div>

      <AuthFormActions
        :primary-label="t('auth.twoFactorVerify')"
        :loading-label="t('auth.verifying')"
        :loading="loading"
        @submit="submitChallenge"
      />
    </form>

    <form v-else id="login-form" class="space-y-5" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="email"
        type="email"
        name="email"
        autocomplete="username"
        inputmode="email"
        field-dir="ltr"
        :label="t('auth.emailLabel')"
        :placeholder="t('auth.emailPlaceholder')"
        :error="fieldErrors.email"
        :success="!!email && !fieldErrors.email"
        reserve-message
        auth
        required
        @blur="onBlur('email')"
      />

      <PasswordInput
        v-model="password"
        :label="t('auth.passwordLabel')"
        :placeholder="t('auth.passwordPlaceholder')"
        :error="fieldErrors.password"
        autocomplete="current-password"
        reserve-message
        required
        @blur="onBlur('password')"
      />

      <div class="flex flex-wrap items-center justify-between gap-3">
        <BaseCheckbox v-model="remember" :label="t('auth.remember')" />
        <RouterLink
          to="/forgot-password"
          class="min-h-11 inline-flex items-center text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"
        >
          {{ t('auth.forgotPassword') }}
        </RouterLink>
      </div>

      <AuthFormActions
        :primary-label="t('auth.signInAction')"
        :loading-label="t('auth.signingIn')"
        :loading="loading"
        @submit="submit"
      />
    </form>

    <p class="border-t border-line pt-5 text-center text-sm text-muted">
      {{ t('auth.login.newHere') }}
      <RouterLink to="/register" class="font-semibold text-brand-ink underline-offset-4 hover:underline">
        {{ t('auth.login.tryFree') }}
      </RouterLink>
    </p>
  </div>
</template>
