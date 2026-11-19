<script setup lang="ts">
import { computed, onMounted, ref, watchEffect } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { CheckCircle2, LoaderCircle, MailCheck, ShieldAlert } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { resendVerification } from '@/services/authService'
import { verifyRegistrationEmail } from '@/services/registrationService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import type { VerifyEmailResult } from '@/types/registration'

/**
 * Email verification landing page, wrapped in the shared AuthLayout.
 *
 * It serves two visitors. A newly registered merchant arrives from the emailed
 * link with no session, carrying signed `user`, `expires` and `signature`; that
 * link is consumed against the API and the result is explained. A signed-in
 * account that has not verified yet sees the resend panel. Neither path grants
 * workspace access on its own.
 */

const { t } = useI18n()
const route = useRoute()
const { store: auth, user } = useAuth()
const toast = useToast()
const { setHeader } = useAuthPageHeader()

const signedUser = computed(() => (typeof route.query.user === 'string' ? route.query.user : ''))
const signedExpires = computed(() => (typeof route.query.expires === 'string' ? route.query.expires : ''))
const signedSignature = computed(() =>
  typeof route.query.signature === 'string' ? route.query.signature : '',
)

const isSignedLink = computed(
  () => signedUser.value !== '' && signedExpires.value !== '' && signedSignature.value !== '',
)

const verifying = ref(false)
const verified = ref<VerifyEmailResult | null>(null)
const verifyError = ref<string | null>(null)

const email = computed(() => user.value?.email ?? '')
const sending = ref(false)
const notice = ref<string | null>(null)
const error = ref<string | null>(null)

const lifecycle = computed(() => verified.value?.lifecycle ?? null)
const workspaceName = computed(() => verified.value?.tenant?.name ?? '')

const verifyBodyKey = computed(() => {
  switch (lifecycle.value?.status) {
    case 'active':
      return 'registrationStatus.activeBody'
    case 'pending_payment':
      return 'registrationStatus.pendingPaymentBody'
    case 'pending_admin_approval':
      return 'registrationStatus.pendingApprovalBody'
    default:
      return 'registrationStatus.pendingEmailBody'
  }
})

watchEffect(() => {
  let title = t('auth.title.verify')
  let subtitle = t('auth.subtitle.verify')

  if (isSignedLink.value) {
    if (verifying.value) {
      title = t('registrationStatus.title')
      subtitle = t('registrationStatus.loading')
    } else if (verified.value && lifecycle.value) {
      title = t('register.confirmEmail')
      subtitle = t(verifyBodyKey.value, { workspace: workspaceName.value })
    } else {
      title = t('registrationStatus.invalidTitle')
      subtitle = verifyError.value ?? t('registrationStatus.invalidBody')
    }
  } else if (auth.isAuthenticated) {
    title = t('auth.checkEmail')
    subtitle = t('auth.checkEmailSubtitle', { email: email.value })
  } else {
    title = t('registrationStatus.invalidTitle')
    subtitle = t('registrationStatus.invalidBody')
  }

  setHeader({ eyebrow: t('auth.eyebrow.verification'), title, subtitle })
})

async function verify(): Promise<void> {
  if (!isSignedLink.value) return

  verifying.value = true
  verifyError.value = null
  try {
    verified.value = await verifyRegistrationEmail(signedUser.value, {
      expires: signedExpires.value,
      signature: signedSignature.value,
    })
  } catch (caught) {
    verifyError.value =
      caught instanceof ApiError && caught.status === 403
        ? t('registrationStatus.invalidBody')
        : caught instanceof ApiError && caught.isNetworkError
          ? t('auth.networkError')
          : t('error.title')
  } finally {
    verifying.value = false
  }
}

async function resend(): Promise<void> {
  notice.value = null
  error.value = null
  sending.value = true
  try {
    await resendVerification(email.value)
    notice.value = t('auth.verificationSent')
    toast.success(t('auth.verificationSent'))
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 429) {
      error.value = t('auth.rateLimited')
    } else if (caught instanceof ApiError && caught.isNetworkError) {
      error.value = t('auth.networkError')
    } else {
      error.value = t('error.title')
    }
  } finally {
    sending.value = false
  }
}

onMounted(() => void verify())
</script>

<template>
  <div>
    <!-- Signed link from the registration email -->
    <div v-if="isSignedLink">
      <div v-if="verifying" class="flex items-center justify-center gap-2 py-16 text-muted" role="status">
        <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
        <span>{{ t('registrationStatus.loading') }}</span>
      </div>

      <template v-else-if="verified && lifecycle">
        <div class="flex flex-col items-center text-center">
          <span class="relative mb-5 grid size-16 place-items-center rounded-2xl bg-success-soft text-success-ink ring-1 ring-success-border">
            <span class="auth-check-ring absolute inset-0 rounded-2xl border border-success" aria-hidden="true" />
            <CheckCircle2 class="auth-check-pop size-7" aria-hidden="true" />
          </span>
          <div class="mt-7 flex w-full flex-wrap justify-center gap-3">
            <BaseButton size="lg" to="/login">{{ t('registrationStatus.goToSignIn') }}</BaseButton>
            <BaseButton size="lg" variant="secondary" to="/registration-status">
              {{ t('registrationStatus.title') }}
            </BaseButton>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="flex flex-col items-center text-center">
          <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-danger-soft text-danger-ink ring-1 ring-danger-border">
            <ShieldAlert class="size-7" aria-hidden="true" />
          </span>
          <div class="mt-7 flex w-full flex-wrap justify-center gap-3">
            <BaseButton size="lg" to="/login">{{ t('registrationStatus.goToSignIn') }}</BaseButton>
            <BaseButton size="lg" variant="ghost" to="/contact">
              {{ t('registrationStatus.contactSupport') }}
            </BaseButton>
          </div>
        </div>
      </template>
    </div>

    <!-- Signed-in account that has not verified yet -->
    <div v-else-if="auth.isAuthenticated">
      <div class="flex flex-col items-center text-center">
        <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-soft-border">
          <MailCheck class="size-7" aria-hidden="true" />
        </span>
        <BaseAlert v-if="error" tone="danger" class="mt-5 w-full text-start" role="alert">
          {{ error }}
        </BaseAlert>
        <BaseAlert v-else-if="notice" tone="success" class="mt-5 w-full text-start">
          {{ notice }}
        </BaseAlert>

        <div class="mt-7 flex w-full flex-wrap items-center justify-center gap-3">
          <BaseButton size="lg" variant="secondary" :loading="sending" @click="resend">
            {{ t('auth.resendVerification') }}
          </BaseButton>
          <RouterLink
            to="/dashboard"
            class="min-h-11 inline-flex items-center text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"
          >
            {{ t('error.goHome') }}
          </RouterLink>
        </div>
      </div>
    </div>

    <!-- Signed-out visitor who opened the page without a link -->
    <div v-else class="flex flex-col items-center text-center">
      <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-soft-border">
        <MailCheck class="size-7" aria-hidden="true" />
      </span>
      <BaseButton size="lg" class="mt-2" to="/login">{{ t('registrationStatus.goToSignIn') }}</BaseButton>
    </div>
  </div>
</template>
