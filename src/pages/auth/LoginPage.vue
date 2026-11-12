<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { Eye, EyeOff } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { ApiError } from '@/lib/axiosClient'
import { ACCOUNT_STATUS_ROUTE, ONBOARDING_ROUTE, isSafeInternalRedirect } from '@/lib/authDestination'
import type { TwoFactorChallenge } from '@/types/auth'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseInput from '@/components/ui/BaseInput.vue'

/**
 * Sign-in.
 *
 * Errors are classified before they are shown: a 401/422 is "your credentials",
 * a 429 is "slow down", a transport failure is "we never reached the server".
 * Server-side field errors are bound to the inputs they belong to instead of
 * being flattened into one banner.
 */

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { store: auth } = useAuth()

const email = ref('')
const password = ref('')
const remember = ref(true)
const showPassword = ref(false)

/** Non-null while the account still owes its second factor. */
const challenge = ref<TwoFactorChallenge | null>(null)
const code = ref('')
const recoveryCode = ref('')
const recoveryMode = ref(false)
let pendingRemember = true

const fieldErrors = ref<Record<string, string>>({})
const formError = ref<string | null>(null)

const expired = computed(() => route.query.reason === 'expired')
const loading = computed(() => auth.loading)

function validate(): boolean {
  const errors: Record<string, string> = {}

  if (!email.value.trim()) {
    errors.email = t('validation.required')
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    errors.email = t('validation.email')
  }

  if (!password.value) {
    errors.password = t('validation.required')
  }

  fieldErrors.value = errors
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
  // A brand-new account with no workspace must create one first; preferences
  // can wait on the dashboard banner rather than delaying that step.
  if (auth.needsOnboarding && auth.homeDestination.name !== ONBOARDING_ROUTE) {
    await router.replace({ name: 'onboarding.preferences' })
    return
  }

  // Honour a protected page the visitor originally asked for, but never a
  // public marketing page: that is how an authenticated merchant used to end
  // up back on the waitlist. Everything else lands on the account resolver.
  const requested = route.query.redirect
  let destination: RouteLocationRaw = auth.homeDestination

  if (isSafeInternalRedirect(requested)) {
    const resolved = router.resolve(requested)
    const isProtectedAppRoute =
      resolved.matched.some((record) => record.meta.requiresAuth) && !resolved.meta.guest

    if (isProtectedAppRoute) {
      destination = requested
    }
  }

  await router.replace(destination)
}

async function submit(): Promise<void> {
  formError.value = null
  if (!validate()) return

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
  }
}

async function submitChallenge(): Promise<void> {
  if (!challenge.value) return

  formError.value = null
  fieldErrors.value = {}

  const value = (recoveryMode.value ? recoveryCode.value : code.value).trim()

  if (!value) {
    fieldErrors.value = recoveryMode.value ? { recovery_code: t('validation.required') } : { code: t('validation.required') }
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
  <div class="surface p-6 shadow-xs sm:p-8">
    <header class="mb-6">
      <h1 class="text-h1 font-semibold tracking-tight text-ink">
        {{ challenge ? t('auth.twoFactorTitle') : t('auth.signIn') }}
      </h1>
      <p class="mt-1.5 text-body text-muted">
        {{ challenge ? t('auth.twoFactorSubtitle') : t('auth.signInSubtitle') }}
      </p>
    </header>

    <BaseAlert v-if="expired && !challenge" tone="warning" class="mb-4">
      {{ t('auth.sessionExpired') }}
    </BaseAlert>

    <BaseAlert v-if="formError" tone="danger" class="mb-4" role="alert">
      {{ formError }}
    </BaseAlert>

    <form v-if="challenge" class="space-y-4" novalidate @submit.prevent="submitChallenge">
      <p class="text-sm text-muted">{{ t('auth.twoFactorPrompt') }}</p>

      <BaseInput
        v-if="!recoveryMode"
        v-model="code"
        name="code"
        autocomplete="one-time-code"
        :label="t('auth.twoFactorCode')"
        :placeholder="t('auth.twoFactorCodePlaceholder')"
        :error="fieldErrors.code"
        required
      />

      <BaseInput
        v-else
        v-model="recoveryCode"
        name="recovery_code"
        autocomplete="one-time-code"
        :label="t('auth.twoFactorRecoveryCode')"
        :hint="t('auth.twoFactorRecoveryHint')"
        :error="fieldErrors.recovery_code"
        required
      />

      <div class="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline"
          @click="switchFactorMethod"
        >
          {{ recoveryMode ? t('auth.twoFactorUseCode') : t('auth.twoFactorUseRecovery') }}
        </button>

        <button
          type="button"
          class="text-sm text-muted underline-offset-4 hover:underline"
          @click="backToPassword"
        >
          {{ t('auth.backToSignIn') }}
        </button>
      </div>

      <BaseButton type="submit" block :loading="loading">
        {{ loading ? t('auth.verifying') : t('auth.twoFactorVerify') }}
      </BaseButton>
    </form>

    <form v-else class="space-y-4" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="email"
        type="email"
        name="email"
        autocomplete="username"
        :label="t('auth.emailLabel')"
        :placeholder="t('auth.emailPlaceholder')"
        :error="fieldErrors.email"
        required
      />

      <BaseInput
        v-model="password"
        :type="showPassword ? 'text' : 'password'"
        name="password"
        autocomplete="current-password"
        :label="t('auth.passwordLabel')"
        :placeholder="t('auth.passwordPlaceholder')"
        :error="fieldErrors.password"
        required
      >
        <template #suffix>
          <button
            type="button"
            class="grid size-7 place-items-center rounded-md text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            :aria-label="showPassword ? t('auth.hidePassword') : t('auth.showPassword')"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            <EyeOff v-if="showPassword" class="size-4" />
            <Eye v-else class="size-4" />
          </button>
        </template>
      </BaseInput>

      <div class="flex items-center justify-between gap-3">
        <BaseCheckbox v-model="remember" :label="t('auth.remember')" />
        <RouterLink
          to="/auth/forgot-password"
          class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline"
        >
          {{ t('auth.forgotPassword') }}
        </RouterLink>
      </div>

      <BaseButton type="submit" block :loading="loading">
        {{ loading ? t('auth.signingIn') : t('auth.signIn') }}
      </BaseButton>
    </form>
  </div>
</template>