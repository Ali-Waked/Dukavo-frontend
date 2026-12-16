<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Clock, LogOut, MailCheck, ShieldAlert, Store } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { resendVerification } from '@/services/authService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'

/**
 * The honest landing page for an account that cannot use a dashboard.
 *
 * `status` is a presentation hint only: it explains why the session resolver
 * sent the visitor here. It never grants access, and an unknown value falls
 * back to a generic explanation instead of echoing arbitrary query text.
 */

type Status =
  | 'invited'
  | 'suspended'
  | 'tenant-suspended'
  | 'tenant-pending-email'
  | 'tenant-pending-payment'
  | 'tenant-pending-approval'
  | 'tenant-rejected'
  | 'unavailable'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { store: auth, user } = useAuth()
const toast = useToast()
const { setHeader } = useAuthPageHeader()

const allowed = new Set<Status>([
  'invited',
  'suspended',
  'tenant-suspended',
  'tenant-pending-email',
  'tenant-pending-payment',
  'tenant-pending-approval',
  'tenant-rejected',
  'unavailable',
])

const status = computed<Status>(() => {
  const value = typeof route.query.status === 'string' ? route.query.status : ''
  return allowed.has(value as Status) ? (value as Status) : 'unavailable'
})

const signedIn = computed(() => auth.isAuthenticated)
const email = computed(() => user.value?.email ?? '')

const copy = computed(() => {
  switch (status.value) {
    case 'invited':
      return {
        eyebrow: t('accountStatus.invitedEyebrow'),
        title: t('accountStatus.invitedTitle'),
        body: t('accountStatus.invitedBody'),
      }
    case 'suspended':
      return {
        eyebrow: t('accountStatus.suspendedEyebrow'),
        title: t('accountStatus.suspendedTitle'),
        body: t('accountStatus.suspendedBody'),
      }
    case 'tenant-suspended':
      return {
        eyebrow: t('accountStatus.tenantEyebrow'),
        title: t('accountStatus.tenantTitle'),
        body: t('accountStatus.tenantBody'),
      }
    case 'tenant-pending-email':
      return {
        eyebrow: t('accountStatus.tenantPendingEmailEyebrow'),
        title: t('accountStatus.tenantPendingEmailTitle'),
        body: t('accountStatus.tenantPendingEmailBody'),
      }
    case 'tenant-pending-payment':
      return {
        eyebrow: t('accountStatus.tenantPendingPaymentEyebrow'),
        title: t('accountStatus.tenantPendingPaymentTitle'),
        body: t('accountStatus.tenantPendingPaymentBody'),
      }
    case 'tenant-pending-approval':
      return {
        eyebrow: t('accountStatus.tenantPendingApprovalEyebrow'),
        title: t('accountStatus.tenantPendingApprovalTitle'),
        body: t('accountStatus.tenantPendingApprovalBody'),
      }
    case 'tenant-rejected':
      return {
        eyebrow: t('accountStatus.tenantRejectedEyebrow'),
        title: t('accountStatus.tenantRejectedTitle'),
        body: t('accountStatus.tenantRejectedBody'),
      }
    default:
      return {
        eyebrow: t('accountStatus.unavailableEyebrow'),
        title: t('accountStatus.unavailableTitle'),
        body: t('accountStatus.unavailableBody'),
      }
  }
})

watchEffect(() => {
  setHeader({ eyebrow: copy.value.eyebrow, title: copy.value.title, subtitle: copy.value.body })
})

const sending = ref(false)
const notice = ref<string | null>(null)
const resendError = ref<string | null>(null)

async function resendEmailVerification(): Promise<void> {
  if (!email.value) return
  sending.value = true
  notice.value = null
  resendError.value = null
  try {
    await resendVerification(email.value)
    notice.value = t('auth.verificationSent')
    toast.success(t('auth.verificationSent'))
  } catch (caught) {
    resendError.value =
      caught instanceof ApiError && caught.status === 429
        ? t('auth.rateLimited')
        : caught instanceof ApiError && caught.isNetworkError
          ? t('auth.networkError')
          : t('error.title')
  } finally {
    sending.value = false
  }
}

async function goToReset(): Promise<void> {
  await auth.logout()
  await router.replace({ name: 'auth.forgot-password' })
}

async function signOut(): Promise<void> {
  await auth.logout()
  await router.replace({ name: 'auth.login' })
}
</script>

<template>
  <div class="space-y-5 text-center">
    <span
      class="mx-auto mb-5 grid size-14 place-items-center rounded-2xl"
      :class="
        status === 'invited' ||
        status === 'tenant-pending-email'
          ? 'bg-brand-soft text-brand-ink ring-1 ring-brand-ring'
          : status === 'tenant-rejected'
            ? 'bg-danger-soft text-danger-ink ring-1 ring-danger-border'
            : 'bg-warning-soft text-warning-ink ring-1 ring-warning-border'
      "
    >
      <MailCheck v-if="status === 'invited' || status === 'tenant-pending-email'" class="size-7" aria-hidden="true" />
      <Store v-else-if="status === 'tenant-suspended'" class="size-7" aria-hidden="true" />
      <Clock v-else-if="status === 'unavailable' || status === 'tenant-pending-approval' || status === 'tenant-pending-payment'" class="size-7" aria-hidden="true" />
      <ShieldAlert v-else class="size-7" aria-hidden="true" />
    </span>

    <p v-if="signedIn && email" class="text-small text-subtle">
      {{ t('accountStatus.signedInAs', { email }) }}
    </p>

    <BaseAlert v-if="resendError" tone="danger" class="mt-5 text-start">{{ resendError }}</BaseAlert>
    <BaseAlert v-else-if="notice" tone="success" class="mt-5 text-start">{{ notice }}</BaseAlert>

    <div class="mt-7 flex flex-wrap justify-center gap-3">
      <BaseButton variant="accent" v-if="status === 'invited'" @click="goToReset">
        {{ t('accountStatus.acceptInvitation') }}
      </BaseButton>

      <BaseButton variant="accent"
        v-else-if="status === 'tenant-pending-email'"
        :loading="sending"
        @click="resendEmailVerification"
      >
        {{ t('auth.resendVerification') }}
      </BaseButton>

      <BaseButton v-if="signedIn" variant="secondary" @click="signOut">
        <LogOut class="size-4" aria-hidden="true" />
        {{ t('common.signOut') }}
      </BaseButton>

      <BaseButton v-else to="/login" variant="secondary">
        {{ t('auth.backToSignIn') }}
      </BaseButton>

      <BaseButton to="/contact" variant="ghost">
        {{ t('accountStatus.contactSupport') }}
      </BaseButton>
    </div>
  </div>
</template>
