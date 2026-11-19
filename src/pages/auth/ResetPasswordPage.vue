<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { CheckCircle2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { ApiError } from '@/lib/axiosClient'
import { resetPassword } from '@/services/authService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import PasswordInput from '@/components/auth/PasswordInput.vue'
import PasswordStrengthMeter from '@/components/auth/PasswordStrengthMeter.vue'
import AuthFormActions from '@/components/auth/AuthFormActions.vue'

/**
 * Set a new password from a mailed token.
 *
 * A missing or stale token is surfaced as a clear "link expired" state with a
 * route back to requesting a new one; a blank form after clicking an email link
 * is indistinguishable from a broken app.
 */

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { setHeader } = useAuthPageHeader()

const email = computed(() => (typeof route.query.email === 'string' ? route.query.email : ''))
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))

const password = ref('')
const confirmation = ref('')
const fieldErrors = ref<Record<string, string>>({})
const formError = ref<string | null>(null)
const loading = ref(false)
const done = ref(false)

const missingToken = computed(() => !token.value || !email.value)

setHeader({
  eyebrow: t('auth.eyebrow.recovery'),
  title: missingToken.value ? t('auth.resetPassword') : t('auth.newPassword'),
  subtitle: missingToken.value ? '' : t('auth.newPasswordSubtitle'),
})

function messageFor(field: 'password' | 'password_confirmation'): string | null {
  if (field === 'password') {
    if (!password.value) return t('validation.required')
    if (password.value.length < 8) return t('validation.passwordMin')
    return null
  }
  if (!confirmation.value) return t('validation.required')
  if (confirmation.value !== password.value) return t('validation.passwordMatch')
  return null
}

function onBlur(field: 'password' | 'password_confirmation'): void {
  const message = messageFor(field)
  if (message) fieldErrors.value[field] = message
  else delete fieldErrors.value[field]
}

async function submit(): Promise<void> {
  if (loading.value) return
  formError.value = null

  const errors: Record<string, string> = {}
  for (const field of ['password', 'password_confirmation'] as const) {
    const message = messageFor(field)
    if (message) errors[field] = message
  }
  fieldErrors.value = errors
  if (Object.keys(errors).length) {
    await nextTick()
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }

  loading.value = true
  try {
    await resetPassword({
      email: email.value,
      token: token.value,
      password: password.value,
      password_confirmation: confirmation.value,
    })
    done.value = true
    setHeader({ title: t('auth.updatePassword'), subtitle: t('auth.passwordUpdated') })
  } catch (error) {
    if (error instanceof ApiError && error.isNetworkError) {
      formError.value = t('auth.networkError')
    } else if (error instanceof ApiError && (error.status === 401 || error.status === 404 || error.status === 419)) {
      formError.value = t('error.unauthorizedBody')
    } else if (error instanceof ApiError && error.fields) {
      const mapped: Record<string, string> = {}
      for (const [field, messages] of Object.entries(error.fields)) {
        if (messages[0]) mapped[field] = messages[0]
      }
      fieldErrors.value = mapped
      formError.value = t('validation.fixFields')
    } else {
      formError.value = t('error.title')
    }
  } finally {
    loading.value = false
  }
}

async function goToLogin(): Promise<void> {
  await router.push('/login')
}
</script>

<template>
  <div>
    <template v-if="done">
      <div class="flex flex-col items-center text-center">
        <span class="relative mb-5 grid size-16 place-items-center rounded-2xl bg-success-soft text-success-ink ring-1 ring-success-border">
          <span class="auth-check-ring absolute inset-0 rounded-2xl border border-success" aria-hidden="true" />
          <CheckCircle2 class="auth-check-pop size-7" aria-hidden="true" />
        </span>
        <p class="text-body text-muted">{{ t('auth.passwordUpdated') }}</p>
        <BaseButton class="mt-7" size="lg" @click="goToLogin">
          {{ t('auth.backToSignIn') }}
        </BaseButton>
      </div>
    </template>

    <template v-else-if="missingToken">
      <BaseAlert tone="danger" role="alert">
        {{ t('error.unauthorizedBody') }}
      </BaseAlert>
      <p class="mt-6 text-center">
        <RouterLink
          to="/forgot-password"
          class="min-h-11 inline-flex items-center text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"
        >
          {{ t('auth.sendResetLink') }}
        </RouterLink>
      </p>
    </template>

    <template v-else>
      <BaseAlert v-if="formError" tone="danger" class="mb-5" role="alert">
        {{ formError }}
      </BaseAlert>

      <form class="space-y-5" novalidate @submit.prevent="submit">
        <div>
          <PasswordInput
            v-model="password"
            :label="t('auth.passwordLabel')"
            :placeholder="t('auth.passwordPlaceholder')"
            :hint="t('validation.passwordMin')"
            :error="fieldErrors.password"
            autocomplete="new-password"
            reserve-message
            required
            @blur="onBlur('password')"
          />
          <PasswordStrengthMeter :password="password" class="mt-3" />
        </div>

        <PasswordInput
          v-model="confirmation"
          :label="t('auth.confirmPassword')"
          :error="fieldErrors.password_confirmation"
          autocomplete="new-password"
          name="password_confirmation"
          reserve-message
          required
          @blur="onBlur('password_confirmation')"
        />

        <AuthFormActions
          :primary-label="t('auth.updatePassword')"
          :loading-label="t('state.saving')"
          :loading="loading"
          @submit="submit"
        />
      </form>

      <p class="mt-6 text-center">
        <RouterLink
          to="/login"
          class="min-h-11 inline-flex items-center text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"
        >
          {{ t('auth.backToSignIn') }}
        </RouterLink>
      </p>
    </template>
  </div>
</template>
