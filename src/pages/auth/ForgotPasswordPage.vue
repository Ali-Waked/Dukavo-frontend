<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { MailCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { ApiError } from '@/lib/axiosClient'
import { forgotPassword } from '@/services/authService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import AuthFormActions from '@/components/auth/AuthFormActions.vue'

/**
 * Password reset request.
 *
 * The success copy is deliberately identical whether or not the address has an
 * account — telling an anonymous visitor "no such user" turns the reset form
 * into a user-enumeration oracle.
 */

const { t } = useI18n()
const { setHeader } = useAuthPageHeader()

const email = ref('')
const fieldError = ref<string | null>(null)
const formError = ref<string | null>(null)
const loading = ref(false)
const sent = ref(false)

setHeader({
  eyebrow: t('auth.eyebrow.recovery'),
  title: t('auth.resetPassword'),
  subtitle: sent.value ? t('auth.resetLinkSent') : t('auth.resetPasswordSubtitle'),
})

function emailError(): string | null {
  if (!email.value.trim()) return t('validation.required')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return t('validation.email')
  return null
}

function onBlur(): void {
  fieldError.value = emailError()
}

async function submit(): Promise<void> {
  if (loading.value) return
  formError.value = null

  const message = emailError()
  fieldError.value = message
  if (message) {
    await nextTick()
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }

  loading.value = true
  try {
    await forgotPassword(email.value.trim())
    sent.value = true
    setHeader({ subtitle: t('auth.resetLinkSent') })
  } catch (error) {
    if (error instanceof ApiError && error.isNetworkError) {
      formError.value = t('auth.networkError')
    } else if (error instanceof ApiError && error.status === 429) {
      formError.value = t('auth.rateLimited')
    } else if (error instanceof ApiError && error.fields?.email?.[0]) {
      fieldError.value = error.fields.email[0]
    } else {
      formError.value = t('error.title')
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <template v-if="sent">
      <div class="flex flex-col items-center text-center">
        <span class="relative mb-5 grid size-16 place-items-center rounded-2xl bg-success-soft text-success-ink ring-1 ring-success-border">
          <span class="auth-check-ring absolute inset-0 rounded-2xl border border-success" aria-hidden="true" />
          <MailCheck class="auth-check-pop size-7" aria-hidden="true" />
        </span>
        <p class="text-body text-muted">{{ t('auth.resetLinkSent') }}</p>

        <div class="mt-7 flex flex-col items-center gap-1">
          <RouterLink
            to="/login"
            class="min-h-11 inline-flex items-center text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"
          >
            {{ t('auth.backToSignIn') }}
          </RouterLink>
        </div>
      </div>
    </template>

    <template v-else>
      <BaseAlert v-if="formError" tone="danger" class="mb-5" role="alert">
        {{ formError }}
      </BaseAlert>

      <form class="space-y-5" novalidate @submit.prevent="submit">
        <BaseInput
          v-model="email"
          type="email"
          name="email"
          autocomplete="email"
          inputmode="email"
          field-dir="ltr"
          :label="t('auth.emailLabel')"
          :placeholder="t('auth.emailPlaceholder')"
          :error="fieldError"
          :success="!!email && !fieldError"
          auth
          required
          @blur="onBlur"
        />

        <AuthFormActions
          :primary-label="t('auth.sendResetLink')"
          :loading-label="t('auth.sending')"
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
