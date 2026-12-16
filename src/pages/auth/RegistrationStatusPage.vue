<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import {
  CheckCircle2,
  Clock,
  CreditCard,
  LoaderCircle,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { ApiError } from '@/lib/axiosClient'
import { fetchRegistrationStatus, type SignedQuery } from '@/services/registrationService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import type { RegistrationStatus } from '@/types/registration'
import { formatCurrency, formatDateTime } from '@/utils/format'
import { statusTone } from '@/utils/status'

/**
 * Public application status.
 *
 * The signed link is the only authority: there is no session and no account id
 * to enumerate. The page polls while a decision is pending, then stops, so a
 * forgotten tab does not keep asking the server forever.
 */

const { t } = useI18n()
const route = useRoute()
const { setHeader } = useAuthPageHeader()

const status = ref<RegistrationStatus | null>(null)
const loading = ref(true)
const refreshing = ref(false)
const error = ref<string | null>(null)
const checkedAt = ref<Date | null>(null)

let timer: ReturnType<typeof setInterval> | null = null

const tenantId = computed(() => (typeof route.query.tenant === 'string' ? route.query.tenant : ''))
const signed = computed<SignedQuery | null>(() => {
  const expires = typeof route.query.expires === 'string' ? route.query.expires : ''
  const signature = typeof route.query.signature === 'string' ? route.query.signature : ''
  return expires && signature ? { expires, signature } : null
})

const lifecycle = computed(() => status.value?.lifecycle ?? null)
const subscription = computed(() => status.value?.subscription ?? null)

const statusKey = computed(() => {
  switch (lifecycle.value?.status) {
    case 'pending_email_verification':
      return 'registrationStatus.pendingEmailTitle'
    case 'pending_payment':
      return 'registrationStatus.pendingPaymentTitle'
    case 'pending_admin_approval':
      return 'registrationStatus.pendingApprovalTitle'
    case 'active':
      return 'registrationStatus.activeTitle'
    case 'rejected':
      return 'registrationStatus.rejectedTitle'
    case 'suspended':
      return 'registrationStatus.suspendedTitle'
    default:
      return 'registrationStatus.title'
  }
})

const bodyKey = computed(() => {
  switch (lifecycle.value?.status) {
    case 'pending_email_verification':
      return 'registrationStatus.pendingEmailBody'
    case 'pending_payment':
      return 'registrationStatus.pendingPaymentBody'
    case 'pending_admin_approval':
      return 'registrationStatus.pendingApprovalBody'
    case 'active':
      return 'registrationStatus.activeBody'
    case 'rejected':
      return 'registrationStatus.rejectedBody'
    case 'suspended':
      return 'registrationStatus.suspendedBody'
    default:
      return 'registrationStatus.subtitle'
  }
})

const workspaceName = computed(() => status.value?.tenant.name ?? '')

// The layout owns the page heading; this view only supplies its state-specific
// copy so the signed status link never shows two titles or a second card.
watchEffect(() => {
  const invalid = !loading.value && (!!error.value || !status.value || !lifecycle.value)
  setHeader({
    eyebrow: t('registrationStatus.eyebrow'),
    title: invalid ? t('registrationStatus.invalidTitle') : t(statusKey.value),
    subtitle: invalid
      ? error.value ?? t('registrationStatus.invalidBody')
      : loading.value
        ? t('registrationStatus.loading')
        : t(bodyKey.value, { workspace: workspaceName.value }),
  })
})

const icon = computed(() => {
  switch (lifecycle.value?.status) {
    case 'active':
      return CheckCircle2
    case 'pending_payment':
      return CreditCard
    case 'rejected':
    case 'suspended':
      return ShieldAlert
    case 'pending_email_verification':
      return MailCheck
    case 'pending_admin_approval':
      return Clock
    default:
      return ShieldCheck
  }
})

const periodLabel = computed(() => {
  const interval = subscription.value?.billing_interval
  if (interval === 'yearly') return t('registrationStatus.perYear')
  if (interval === 'one_time') return t('registrationStatus.oneTime')
  return t('registrationStatus.perMonth')
})

const isPending = computed(() =>
  ['pending_email_verification', 'pending_payment', 'pending_admin_approval'].includes(
    lifecycle.value?.status ?? '',
  ),
)

function startPolling(): void {
  if (timer) clearInterval(timer)
  timer = setInterval(() => {
    if (isPending.value && !refreshing.value) void load(false)
  }, 30000)
}

async function load(initial = true): Promise<void> {
  if (!signed.value || !tenantId.value) {
    error.value = t('registrationStatus.invalidBody')
    loading.value = false
    return
  }

  if (initial) loading.value = true
  else refreshing.value = true
  error.value = null

  try {
    status.value = await fetchRegistrationStatus(tenantId.value, signed.value)
    checkedAt.value = new Date()
    startPolling()
  } catch (caught) {
    if (caught instanceof ApiError && caught.isNetworkError) {
      error.value = t('auth.networkError')
    } else if (caught instanceof ApiError && caught.status === 403) {
      error.value = t('registrationStatus.invalidBody')
    } else {
      error.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
    }
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

function openCheckout(): void {
  if (subscription.value?.checkout_url) window.location.assign(subscription.value.checkout_url)
}

onMounted(() => void load())
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="space-y-5">
    <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-muted" role="status">
      <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
      <span>{{ t('registrationStatus.loading') }}</span>
    </div>

    <template v-else-if="status && lifecycle">
      <div class="flex flex-col items-center gap-3">
        <span
          class="grid size-14 place-items-center rounded-2xl"
          :class="
            lifecycle.status === 'active'
              ? 'bg-success-soft text-success-ink ring-1 ring-success-border'
              : lifecycle.status === 'rejected' || lifecycle.status === 'suspended'
                ? 'bg-danger-soft text-danger-ink ring-1 ring-danger-border'
                : 'bg-warning-soft text-warning-ink ring-1 ring-warning-border'
          "
        >
          <component :is="icon" class="size-7" aria-hidden="true" />
        </span>
        <BaseBadge :tone="statusTone(lifecycle.status)" dot>
          {{ lifecycle.status_label }}
        </BaseBadge>
      </div>

      <BaseAlert v-if="error" tone="danger">{{ error }}</BaseAlert>

      <dl class="space-y-3 rounded-2xl border border-line bg-surface p-4 text-sm">
        <div class="flex items-center justify-between gap-4">
          <dt class="text-muted">{{ t('registrationStatus.workspace') }}</dt>
          <dd class="text-end font-medium text-ink">{{ status.tenant.name }}</dd>
        </div>

        <template v-if="subscription">
          <div class="flex items-center justify-between gap-4">
            <dt class="text-muted">{{ t('registrationStatus.plan') }}</dt>
            <dd class="text-end font-medium text-ink">
              {{ subscription.plan ?? t('registrationStatus.freePlan') }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-4">
            <dt class="text-muted">{{ t('registrationStatus.price') }}</dt>
            <dd class="text-end font-medium text-ink">
              <template v-if="subscription.price > 0">
                {{ formatCurrency(subscription.price, subscription.currency) }} · {{ periodLabel }}
              </template>
              <template v-else>{{ t('registrationStatus.freePlan') }}</template>
            </dd>
          </div>
        </template>
      </dl>

      <div v-if="lifecycle.status === 'rejected' && lifecycle.rejection_reason" class="mt-4">
        <BaseAlert tone="danger" :title="t('registrationStatus.rejectionReason')">
          {{ lifecycle.rejection_reason }}
        </BaseAlert>
      </div>

      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <template v-if="lifecycle.status === 'pending_payment'">
          <BaseButton variant="accent" v-if="subscription?.checkout_url" @click="openCheckout">
            {{ t('registrationStatus.checkout') }}
          </BaseButton>
          <BaseAlert v-else tone="warning" class="w-full">
            {{ t('registrationStatus.checkoutUnavailable') }}
          </BaseAlert>
        </template>

        <BaseButton variant="accent" v-else-if="lifecycle.status === 'active'" to="/login">
          {{ t('registrationStatus.goToSignIn') }}
        </BaseButton>

        <BaseButton
          v-if="isPending"
          variant="secondary"
          :icon="RefreshCw"
          :loading="refreshing"
          @click="load(false)"
        >
          {{ t('registrationStatus.refresh') }}
        </BaseButton>

        <BaseButton v-if="lifecycle.status === 'rejected' || lifecycle.status === 'suspended'" to="/contact" variant="secondary">
          {{ t('registrationStatus.contactSupport') }}
        </BaseButton>

        <BaseButton v-if="lifecycle.status !== 'active'" to="/login" variant="ghost">
          {{ t('register.signIn') }}
        </BaseButton>
      </div>

      <p v-if="checkedAt" class="mt-5 text-center text-caption text-subtle">
        {{ t('registrationStatus.lastChecked', { time: formatDateTime(checkedAt.toISOString()) }) }}
      </p>
    </template>

    <template v-else>
      <div class="text-center">
        <span class="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-danger-soft text-danger-ink">
          <ShieldAlert class="size-7" aria-hidden="true" />
        </span>

        <div class="flex flex-wrap justify-center gap-3">
          <BaseButton variant="accent" to="/login">{{ t('registrationStatus.goToSignIn') }}</BaseButton>
          <BaseButton to="/contact" variant="secondary">{{ t('registrationStatus.contactSupport') }}</BaseButton>
        </div>
      </div>
    </template>
  </div>
</template>
