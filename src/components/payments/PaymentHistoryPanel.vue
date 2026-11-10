<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  CheckCircle2,
  Eye,
  RefreshCw,
  Wallet,
  XCircle,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchMerchantPayment,
  fetchMerchantPayments,
  refundMerchantPayment,
  syncMerchantPayment,
} from '@/services/paymentService'
import type {
  MerchantPayment,
  PaymentAttemptStatus,
  PaymentRefund,
} from '@/types/payments'
import { formatCurrency, formatDateTime } from '@/utils/format'

/**
 * Merchant payment attempts.
 *
 * A payment is only shown as succeeded when the provider's signed answer said
 * so. Refunds are bounded by what the original capture still has available;
 * the server enforces that ceiling again even though the UI shows it.
 */
const props = defineProps<{ storeId: number | string; canManage: boolean }>()

const { t } = useI18n()
const toast = useToast()

const rows = ref<MerchantPayment[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const status = ref('')

const detailOpen = ref(false)
const detail = ref<MerchantPayment | null>(null)
const detailLoading = ref(false)
const syncing = ref(false)

const refundOpen = ref(false)
const refundAmount = ref('')
const refundReason = ref('')
const refunding = ref(false)
const refundError = ref<string | null>(null)

const STATUS_TONE: Record<PaymentAttemptStatus, 'success' | 'warning' | 'neutral' | 'danger' | 'info'> = {
  pending: 'warning',
  requires_action: 'info',
  processing: 'info',
  succeeded: 'success',
  failed: 'danger',
  cancelled: 'neutral',
  expired: 'neutral',
}

const statusOptions = computed(() => [
  { value: '', label: t('payments.history.anyStatus') },
  { value: 'pending', label: t('payments.status.pending') },
  { value: 'requires_action', label: t('payments.status.requires_action') },
  { value: 'processing', label: t('payments.status.processing') },
  { value: 'succeeded', label: t('payments.status.succeeded') },
  { value: 'failed', label: t('payments.status.failed') },
  { value: 'cancelled', label: t('payments.status.cancelled') },
  { value: 'expired', label: t('payments.status.expired') },
])

const refundedAmount = computed(() =>
  (detail.value?.refunds ?? [])
    .filter((refund: PaymentRefund) => refund.status === 'succeeded')
    .reduce((total, refund) => total + refund.amount, 0),
)

const refundableAmount = computed(() =>
  Math.max(0, Number(detail.value?.amount ?? 0) - refundedAmount.value),
)

const canRefund = computed(
  () =>
    props.canManage &&
    detail.value?.status === 'succeeded' &&
    refundableAmount.value > 0,
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function money(value: number, currency?: string | null): string {
  return formatCurrency(value, currency ?? detail.value?.currency ?? undefined)
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `refund-${crypto.randomUUID()}`
  }
  return `refund-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const result = await fetchMerchantPayments({
      store_id: Number(props.storeId),
      status: status.value || undefined,
      per_page: 25,
    })
    rows.value = result.data
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function openDetail(payment: MerchantPayment): Promise<void> {
  detailOpen.value = true
  detailLoading.value = true
  detail.value = payment
  refundOpen.value = false
  refundError.value = null

  try {
    detail.value = await fetchMerchantPayment(payment.id)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    detailLoading.value = false
  }
}

async function sync(): Promise<void> {
  if (!detail.value || syncing.value) return

  syncing.value = true

  try {
    detail.value = await syncMerchantPayment(detail.value.id)
    toast.success(t('payments.history.synced'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    syncing.value = false
  }
}

function openRefund(): void {
  refundAmount.value = refundableAmount.value.toFixed(2)
  refundReason.value = ''
  refundError.value = null
  refundOpen.value = true
}

async function submitRefund(): Promise<void> {
  if (!detail.value || refunding.value) return

  const amount = Number(refundAmount.value)

  if (!Number.isFinite(amount) || amount <= 0) {
    refundError.value = t('payments.refund.invalidAmount')
    return
  }

  if (amount > refundableAmount.value) {
    refundError.value = t('payments.refund.exceedsBalance')
    return
  }

  refunding.value = true
  refundError.value = null

  try {
    await refundMerchantPayment(detail.value.id, {
      amount: amount.toFixed(2),
      reason: refundReason.value.trim() || null,
      idempotency_key: newIdempotencyKey(),
    })
    toast.success(t('payments.refund.submitted'))
    refundOpen.value = false
    detail.value = await fetchMerchantPayment(detail.value.id)
    await load()
  } catch (caught) {
    refundError.value = errorMessage(caught)
  } finally {
    refunding.value = false
  }
}

watch(status, () => void load())

onMounted(load)
</script>

<template>
  <section class="surface space-y-4 p-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-h4 font-semibold text-ink">{{ t('payments.history.title') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('payments.history.subtitle') }}</p>
      </div>

      <div class="flex items-center gap-2">
        <BaseSelect v-model="status" :options="statusOptions" class="w-44" />
        <BaseButton variant="ghost" size="sm" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </div>
    </div>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">{{ error }}</BaseAlert>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
    </div>

    <BaseEmptyState
      v-else-if="rows.length === 0"
      :icon="Wallet"
      :title="t('payments.history.emptyTitle')"
      :description="t('payments.history.emptyBody')"
    />

    <ul v-else class="divide-y divide-line rounded-lg border border-line">
      <li v-for="payment in rows" :key="payment.id" class="flex flex-wrap items-center gap-3 p-4">
        <span
          class="grid size-9 shrink-0 place-items-center rounded-lg"
          :class="payment.status === 'succeeded' ? 'bg-success-soft text-success-ink' : 'bg-surface-2 text-muted'"
        >
          <CheckCircle2 v-if="payment.status === 'succeeded'" class="size-4" aria-hidden="true" />
          <XCircle v-else class="size-4" aria-hidden="true" />
        </span>

        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
            {{ payment.order_number ?? `#${payment.order_id}` }}
            <BaseBadge :tone="STATUS_TONE[payment.status]" dot>{{ payment.status_label }}</BaseBadge>
          </p>
          <p class="mt-0.5 text-caption text-muted">
            {{ payment.provider.name ?? t('payments.connection.unknownProvider') }} ·
            {{ payment.method_code ?? t('payments.history.unknownMethod') }} ·
            {{ payment.created_at ? formatDateTime(payment.created_at) : '' }}
          </p>
          <p v-if="payment.failure_reason" class="mt-0.5 text-caption text-danger-ink">
            {{ payment.failure_reason }}
          </p>
        </div>

        <p class="shrink-0 text-sm font-semibold tabular-nums text-ink">
          {{ money(payment.amount, payment.currency) }}
        </p>

        <BaseButton variant="secondary" size="sm" :icon="Eye" @click="openDetail(payment)">
          {{ t('payments.history.view') }}
        </BaseButton>
      </li>
    </ul>

    <!-- Detail -->
    <BaseModal
      :open="detailOpen"
      :title="t('payments.history.detailTitle')"
      size="lg"
      @close="detailOpen = false"
    >
      <div v-if="detailLoading" class="space-y-3">
        <BaseSkeleton block height="h-20" />
        <BaseSkeleton block height="h-32" />
      </div>

      <div v-else-if="detail" class="space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p class="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
              {{ detail.order_number ?? `#${detail.order_id}` }}
              <BaseBadge :tone="STATUS_TONE[detail.status]" dot>{{ detail.status_label }}</BaseBadge>
            </p>
            <p class="mt-1 text-caption text-muted">
              {{ detail.provider.name ?? t('payments.connection.unknownProvider') }} ·
              {{ detail.method_code ?? t('payments.history.unknownMethod') }} ·
              {{ t('payments.history.attempt', { number: detail.attempt_number }) }}
            </p>
          </div>

          <p class="text-lg font-semibold tabular-nums text-ink">
            {{ money(detail.amount, detail.currency) }}
          </p>
        </div>

        <dl class="grid gap-3 rounded-lg border border-line bg-surface-2/40 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-caption text-subtle">{{ t('payments.history.reference') }}</dt>
            <dd class="mt-0.5 font-mono text-caption text-ink" dir="ltr">{{ detail.reference ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-caption text-subtle">{{ t('payments.history.paidAt') }}</dt>
            <dd class="mt-0.5 text-ink">{{ detail.paid_at ? formatDateTime(detail.paid_at) : '—' }}</dd>
          </div>
          <div>
            <dt class="text-caption text-subtle">{{ t('payments.history.createdAt') }}</dt>
            <dd class="mt-0.5 text-ink">{{ detail.created_at ? formatDateTime(detail.created_at) : '—' }}</dd>
          </div>
          <div>
            <dt class="text-caption text-subtle">{{ t('payments.history.refundable') }}</dt>
            <dd class="mt-0.5 text-ink">{{ money(refundableAmount, detail.currency) }}</dd>
          </div>
        </dl>

        <p v-if="detail.failure_reason" class="rounded-lg bg-danger-soft p-3 text-sm text-danger-ink">
          {{ detail.failure_reason }}
        </p>

        <div v-if="(detail.transactions ?? []).length > 0">
          <h3 class="text-sm font-semibold text-ink">{{ t('payments.history.ledger') }}</h3>
          <ul class="mt-2 divide-y divide-line rounded-lg border border-line">
            <li
              v-for="transaction in detail.transactions"
              :key="transaction.id"
              class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-caption"
            >
              <span class="font-medium text-ink">{{ transaction.type }}</span>
              <span class="text-muted">{{ transaction.status }} · {{ money(transaction.amount, transaction.currency) }}</span>
            </li>
          </ul>
        </div>

        <div v-if="(detail.refunds ?? []).length > 0">
          <h3 class="text-sm font-semibold text-ink">{{ t('payments.history.refunds') }}</h3>
          <ul class="mt-2 divide-y divide-line rounded-lg border border-line">
            <li
              v-for="refund in detail.refunds"
              :key="refund.id"
              class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-caption"
            >
              <span class="font-medium text-ink">{{ refund.status_label }}</span>
              <span class="text-muted">{{ money(refund.amount, refund.currency) }} · {{ refund.reason ?? '—' }}</span>
            </li>
          </ul>
        </div>

        <BaseAlert v-if="refundOpen" tone="warning" dismissible @dismiss="refundOpen = false">
          {{ t('payments.refund.warning') }}
        </BaseAlert>

        <div v-if="refundOpen" class="space-y-3 rounded-lg border border-line p-4">
          <BaseInput
            v-model="refundAmount"
            type="number"
            step="0.01"
            min="0.01"
            :label="t('payments.refund.amount')"
            :hint="t('payments.refund.amountHint', { amount: money(refundableAmount, detail.currency) })"
            :error="refundError"
          />
          <BaseTextarea
            v-model="refundReason"
            :label="t('payments.refund.reason')"
            :rows="3"
          />
          <div class="flex justify-end gap-2">
            <BaseButton variant="secondary" :disabled="refunding" @click="refundOpen = false">
              {{ t('action.cancel') }}
            </BaseButton>
            <BaseButton variant="danger" :icon="RefreshCw" :loading="refunding" :disabled="refunding" @click="submitRefund">
              {{ t('payments.refund.submit') }}
            </BaseButton>
          </div>
        </div>
      </div>

      <template #footer>
        <BaseButton
          v-if="detail && canManage"
          variant="secondary"
          :icon="RefreshCw"
          :loading="syncing"
          :disabled="syncing"
          @click="sync"
        >
          {{ t('payments.history.sync') }}
        </BaseButton>
        <BaseButton
          v-if="canRefund && !refundOpen"
          variant="danger"
          :icon="RefreshCw"
          @click="openRefund"
        >
          {{ t('payments.refund.start') }}
        </BaseButton>
        <BaseButton variant="secondary" @click="detailOpen = false">
          {{ t('common.close') }}
        </BaseButton>
      </template>
    </BaseModal>
  </section>
</template>
