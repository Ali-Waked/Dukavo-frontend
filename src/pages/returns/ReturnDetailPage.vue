<script setup lang="ts">
import { statusLabel } from '@/utils/statusLabel'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeftRight, CheckCircle2, ClipboardCheck, Banknote, RefreshCw } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  fetchReturn,
  fetchReturnTransitions,
  inspectReturn,
  refundReturn,
  transitionReturn,
} from '@/services/returnService'
import type {
  InspectReturnPayload,
  ReturnItem,
  ReturnItemCondition,
  ReturnInventoryOutcome,
  ReturnRequest,
  ReturnStatus,
  ReturnTransitions,
} from '@/types/returns'
import { statusTone } from '@/utils/status'
import { formatCurrency, formatDateTime, formatNumber } from '@/utils/format'

/**
 * One return case.
 *
 * The screen never guesses where a case may go: the allowed transitions come
 * from the server when the dialog opens. Inspection and refund are separate
 * actions because they change stock and money respectively, and they are only
 * offered when the server says they will succeed (`can_inspect`, `can_refund`).
 */

const route = useRoute()
const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const id = computed(() => Number(route.params.id))

const entry = ref<ReturnRequest | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const notFound = ref(false)

const canManage = computed(() => auth.can('returns.manage'))
const canRefund = computed(() => auth.can('returns.refund'))

const items = computed(() => entry.value?.items ?? [])
const history = computed(() => entry.value?.status_history ?? [])
const refunds = computed(() => entry.value?.refunds ?? [])

function statusText(value: string | null | undefined): string {
  return value ? tDynamic('status.return', value) : '—'
}

function messageOf(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }
  return t('error.title')
}

async function load(): Promise<void> {
  if (!Number.isFinite(id.value) || id.value <= 0) {
    notFound.value = true
    loading.value = false
    return
  }

  loading.value = true
  error.value = null
  notFound.value = false

  try {
    entry.value = await fetchReturn(id.value)
  } catch (caught) {
    entry.value = null
    if (caught instanceof ApiError && caught.status === 404) {
      notFound.value = true
    } else {
      error.value = messageOf(caught)
    }
  } finally {
    loading.value = false
  }
}

/* ------------------------------------------------------------- transition */

const transitionOpen = ref(false)
const transitions = ref<ReturnTransitions | null>(null)
const transitionStatus = ref('')
const transitionNote = ref('')
const rejectionReason = ref('')
const waiveRefund = ref(false)
const transitionError = ref<string | null>(null)
const loadingTransitions = ref(false)
const transitioning = ref(false)

/**
 * Inspection and refund are dedicated actions with their own side effects, so
 * they never appear as plain status buttons even though the enum allows them.
 */
const transitionOptions = computed(() =>
  (transitions.value?.allowed ?? [])
    .filter((option) => option.status !== 'inspected' && option.status !== 'refund_pending')
    .map((option) => ({ value: option.status, label: statusText(option.status) })),
)

const isRejecting = computed(() => transitionStatus.value === 'rejected')
const isCompleting = computed(() => transitionStatus.value === 'completed')

async function openTransition(): Promise<void> {
  transitionOpen.value = true
  transitions.value = null
  transitionStatus.value = ''
  transitionNote.value = ''
  rejectionReason.value = ''
  waiveRefund.value = false
  transitionError.value = null
  loadingTransitions.value = true

  try {
    transitions.value = await fetchReturnTransitions(id.value)
  } catch (caught) {
    transitionError.value = messageOf(caught)
  } finally {
    loadingTransitions.value = false
  }
}

async function submitTransition(): Promise<void> {
  const next = transitionStatus.value as ReturnStatus
  if (!next) return

  transitioning.value = true
  transitionError.value = null

  try {
    await transitionReturn(id.value, {
      status: next,
      note: transitionNote.value.trim() || null,
      rejection_reason: isRejecting.value ? rejectionReason.value.trim() || null : null,
      waive_refund: isCompleting.value ? waiveRefund.value : false,
    })

    toast.success(t('returns.transitioned', { status: statusText(next) }))
    transitionOpen.value = false
    await load()
  } catch (caught) {
    transitionError.value = messageOf(caught)
  } finally {
    transitioning.value = false
  }
}

/* --------------------------------------------------------------- inspect */

const inspectOpen = ref(false)
const inspecting = ref(false)
const inspectError = ref<string | null>(null)
const inspectNote = ref('')
const inspectLines = ref<
  Array<{
    id: number
    quantity: number
    condition: string
    inventory_outcome: string
  }>
>([])

const conditionOptions = computed(() =>
  (['unopened', 'opened', 'used', 'damaged', 'defective'] as ReturnItemCondition[]).map((value) => ({
    value,
    label: t(`returns.condition.${value}` as Parameters<typeof t>[0]),
  })),
)

const outcomeOptions = computed(() =>
  (['restock', 'damaged', 'quarantined', 'not_eligible'] as ReturnInventoryOutcome[]).map((value) => ({
    value,
    label: t(`returns.outcome.${value}` as Parameters<typeof t>[0]),
  })),
)

function openInspect(): void {
  inspectOpen.value = true
  inspectError.value = null
  inspectNote.value = ''
  inspectLines.value = items.value.map((item: ReturnItem) => ({
    id: item.id,
    quantity: item.quantity,
    condition: item.condition ?? 'unopened',
    inventory_outcome: item.inventory_outcome ?? 'restock',
  }))
}

function setInspectQuantity(lineId: number, value: number | string): void {
  const line = inspectLines.value.find((entry) => entry.id === lineId)
  if (!line) return
  line.quantity = Math.max(0, Number(value) || 0)
}

async function submitInspection(): Promise<void> {
  inspecting.value = true
  inspectError.value = null

  const payload: InspectReturnPayload = {
    note: inspectNote.value.trim() || null,
    items: inspectLines.value.map((line) => ({
      id: line.id,
      condition: line.condition as ReturnItemCondition,
      inventory_outcome: line.inventory_outcome as ReturnInventoryOutcome,
      quantity: Number(line.quantity),
    })),
  }

  try {
    await inspectReturn(id.value, payload)
    toast.success(t('returns.inspected'))
    inspectOpen.value = false
    await load()
  } catch (caught) {
    inspectError.value = messageOf(caught)
  } finally {
    inspecting.value = false
  }
}

/* ---------------------------------------------------------------- refund */

const refundOpen = ref(false)
const refunding = ref(false)
const refundError = ref<string | null>(null)
const refundAmount = ref('')
const refundReason = ref('')

const refundable = computed(() => entry.value?.remaining_refundable ?? 0)

function openRefund(): void {
  refundOpen.value = true
  refundError.value = null
  refundAmount.value = refundable.value.toFixed(2)
  refundReason.value = ''
}

async function submitRefund(): Promise<void> {
  refunding.value = true
  refundError.value = null

  try {
    await refundReturn(id.value, {
      amount: Number(refundAmount.value) > 0 ? Number(refundAmount.value) : null,
      reason: refundReason.value.trim() || null,
    })
    toast.success(t('returns.refundSubmitted'))
    refundOpen.value = false
    await load()
  } catch (caught) {
    refundError.value = messageOf(caught)
  } finally {
    refunding.value = false
  }
}

watch(id, () => {
  entry.value = null
  void load()
})

onMounted(() => void load())
</script>

<template>
  <div class="space-y-5">
    <div v-if="loading" class="space-y-5">
      <BaseSkeleton height="h-8" block />
      <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <BaseSkeleton class="xl:col-span-2" :rows="6" height="h-5" />
        <BaseSkeleton :rows="5" height="h-5" />
      </div>
    </div>

    <BaseEmptyState
      v-else-if="notFound"
      :title="t('returns.notFound')"
      :description="t('returns.notFoundBody')"
    >
      <template #action>
        <BaseButton to="/returns">{{ t('returns.backToList') }}</BaseButton>
      </template>
    </BaseEmptyState>

    <BaseAlert v-else-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <template v-else-if="entry">
      <PageHeader :title="entry.reference">
        <template #actions>
          <BaseBadge :tone="statusTone(entry.status)" dot>{{ statusLabel('return', entry.status, entry.status_label) }}</BaseBadge>
          <BaseBadge tone="neutral">{{ entry.resolution_label }}</BaseBadge>

          <BaseButton variant="secondary" to="/returns">{{ t('returns.backToList') }}</BaseButton>

          <BaseButton
            v-if="canManage && entry.can_inspect"
            variant="secondary"
            :icon="ClipboardCheck"
            @click="openInspect"
          >
            {{ t('returns.inspectTitle') }}
          </BaseButton>

          <BaseButton
            v-if="canRefund && entry.can_refund"
            variant="secondary"
            :icon="Banknote"
            @click="openRefund"
          >
            {{ t('returns.refund') }}
          </BaseButton>

          <BaseButton
            v-if="canManage && entry.allowed_transitions.length > 0"
            :icon="ArrowLeftRight"
            @click="openTransition"
          >
            {{ t('returns.transitionTitle') }}
          </BaseButton>
        </template>
      </PageHeader>

      <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div class="space-y-5 xl:col-span-2">
          <section class="surface p-5" :aria-label="t('returns.items')">
            <h2 class="text-h4 font-semibold text-ink">{{ t('returns.items') }}</h2>

            <div class="mt-4 overflow-x-auto">
              <table class="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th scope="col" class="border-b border-line px-4 py-2.5 text-start text-caption font-semibold uppercase tracking-wide text-muted">
                      {{ t('common.product') }}
                    </th>
                    <th scope="col" class="border-b border-line px-4 py-2.5 text-end text-caption font-semibold uppercase tracking-wide text-muted">
                      {{ t('common.quantity') }}
                    </th>
                    <th scope="col" class="border-b border-line px-4 py-2.5 text-end text-caption font-semibold uppercase tracking-wide text-muted">
                      {{ t('common.price') }}
                    </th>
                    <th scope="col" class="border-b border-line px-4 py-2.5 text-end text-caption font-semibold uppercase tracking-wide text-muted">
                      {{ t('returns.refund') }}
                    </th>
                    <th scope="col" class="border-b border-line px-4 py-2.5 text-start text-caption font-semibold uppercase tracking-wide text-muted">
                      {{ t('returns.condition') }}
                    </th>
                  </tr>
                </thead>

                <tbody class="divide-y divide-line">
                  <tr v-for="item in items" :key="item.id">
                    <td class="px-4 py-3">
                      <span class="font-medium text-ink">{{ item.name ?? '—' }}</span>
                      <span v-if="item.sku" class="mt-0.5 block text-caption text-subtle">{{ item.sku }}</span>
                      <span v-if="item.replacement" class="mt-1 block text-caption text-muted">
                        {{ item.replacement.name }}
                        <template v-if="item.replacement.sku"> · {{ item.replacement.sku }}</template>
                        × {{ formatNumber(item.replacement.quantity) }}
                      </span>
                    </td>

                    <td class="px-4 py-3 text-end tabular-nums text-muted">
                      {{ formatNumber(item.inspected_quantity ?? item.quantity) }}
                    </td>

                    <td class="px-4 py-3 text-end tabular-nums text-muted">
                      {{ formatCurrency(item.unit_price, entry.currency) }}
                    </td>

                    <td class="px-4 py-3 text-end font-medium tabular-nums text-ink">
                      {{ formatCurrency(item.refund_amount, entry.currency) }}
                    </td>

                    <td class="px-4 py-3">
                      <BaseBadge v-if="item.condition" tone="neutral">{{ item.condition_label }}</BaseBadge>
                      <span v-else class="text-subtle">—</span>
                      <span v-if="item.inventory_outcome" class="mt-1 block text-caption text-subtle">
                        {{ item.inventory_outcome_label }}
                      </span>
                    </td>
                  </tr>

                  <tr v-if="items.length === 0">
                    <td colspan="5" class="px-4 py-6 text-center text-sm text-muted">
                      {{ t('state.empty') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="surface p-5" :aria-label="t('returns.refunds')">
            <h2 class="text-h4 font-semibold text-ink">{{ t('returns.refunds') }}</h2>

            <ol v-if="refunds.length > 0" class="mt-4 space-y-4">
              <li v-for="refund in refunds" :key="refund.id" class="border-s-2 border-line ps-4">
                <p class="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                  <span>{{ refund.status_label }}</span>
                  <span class="tabular-nums">{{ formatCurrency(refund.amount, refund.currency) }}</span>
                </p>
                <p v-if="refund.reason" class="mt-1 text-sm text-muted">{{ refund.reason }}</p>
                <p v-if="refund.failure_reason" class="mt-1 text-sm text-danger-ink">{{ refund.failure_reason }}</p>
                <p class="mt-1 text-caption text-subtle">{{ formatDateTime(refund.processed_at ?? refund.created_at) }}</p>
              </li>
            </ol>

            <p v-else class="mt-4 text-sm text-muted">{{ t('returns.refundsEmpty') }}</p>
          </section>

          <section class="surface p-5" :aria-label="t('returns.timeline')">
            <h2 class="text-h4 font-semibold text-ink">{{ t('returns.timeline') }}</h2>

            <ol v-if="history.length > 0" class="mt-4 space-y-4">
              <li v-for="line in history" :key="line.id" class="border-s-2 border-line ps-4">
                <p class="text-sm font-medium text-ink">
                  {{ statusText(line.from_status) }} → {{ statusText(line.to_status) }}
                </p>
                <p v-if="line.note" class="mt-1 whitespace-pre-wrap text-sm text-muted">{{ line.note }}</p>
                <p class="mt-1 text-caption text-subtle">
                  {{ formatDateTime(line.created_at) }}
                  <template v-if="line.user"> · {{ line.user.name }}</template>
                </p>
              </li>
            </ol>

            <p v-else class="mt-4 text-sm text-muted">{{ t('returns.timelineEmpty') }}</p>
          </section>
        </div>

        <div class="space-y-5">
          <section class="surface p-5" :aria-label="t('returns.summary')">
            <h2 class="text-h4 font-semibold text-ink">{{ t('returns.summary') }}</h2>

            <dl class="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div>
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.order') }}</dt>
                <dd class="mt-1 text-sm text-ink">
                  <RouterLink
                    v-if="entry.order_number"
                    :to="{ name: 'orders.show', params: { orderNumber: entry.order_number } }"
                    class="font-medium hover:text-brand-ink"
                    dir="ltr"
                  >
                    {{ entry.order_number }}
                  </RouterLink>
                  <span v-else>—</span>
                </dd>
              </div>

              <div>
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.customer') }}</dt>
                <dd class="mt-1 text-sm text-ink">
                  <RouterLink
                    v-if="entry.customer"
                    :to="{ name: 'customers.show', params: { id: entry.customer.id } }"
                    class="font-medium hover:text-brand-ink"
                  >
                    {{ entry.customer.name }}
                  </RouterLink>
                  <span v-else>—</span>
                </dd>
              </div>

              <div>
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.reason') }}</dt>
                <dd class="mt-1 text-sm text-ink">{{ entry.reason_label }}</dd>
              </div>

              <div>
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.requested') }}</dt>
                <dd class="mt-1 text-sm text-ink">{{ formatDateTime(entry.requested_at ?? entry.created_at) }}</dd>
              </div>

              <div class="sm:col-span-2">
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.shippingPaidBy') }}</dt>
                <dd class="mt-1 text-sm text-ink">{{ entry.shipping_responsibility_label }}</dd>
              </div>

              <div>
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.refunded') }}</dt>
                <dd class="mt-1 text-sm font-semibold tabular-nums text-ink">
                  {{ formatCurrency(entry.refunded_total, entry.currency) }}
                </dd>
              </div>

              <div>
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.remaining') }}</dt>
                <dd class="mt-1 text-sm font-semibold tabular-nums text-ink">
                  {{ formatCurrency(entry.remaining_refundable, entry.currency) }}
                </dd>
              </div>

              <div v-if="entry.price_difference !== 0">
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.priceDifference') }}</dt>
                <dd class="mt-1 text-sm font-semibold tabular-nums text-ink">
                  {{ formatCurrency(entry.price_difference, entry.currency) }}
                </dd>
              </div>

              <div v-if="entry.replacement_order" class="sm:col-span-2">
                <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.replacementOrder') }}</dt>
                <dd class="mt-1 text-sm">
                  <RouterLink
                    :to="{ name: 'orders.show', params: { orderNumber: entry.replacement_order.order_number } }"
                    class="font-medium text-brand-ink hover:underline"
                    dir="ltr"
                  >
                    {{ entry.replacement_order.order_number }}
                  </RouterLink>
                </dd>
              </div>
            </dl>

            <div v-if="entry.description" class="mt-5 border-t border-line pt-4">
              <p class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.description') }}</p>
              <p class="mt-1 whitespace-pre-wrap text-sm text-muted">{{ entry.description }}</p>
            </div>

            <div v-if="entry.rejection_reason" class="mt-4">
              <p class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.rejectionReason') }}</p>
              <p class="mt-1 whitespace-pre-wrap text-sm text-muted">{{ entry.rejection_reason }}</p>
            </div>
          </section>

          <section v-if="entry.internal_note" class="surface p-5" :aria-label="t('returns.internalNote')">
            <h2 class="text-h4 font-semibold text-ink">{{ t('returns.internalNote') }}</h2>
            <p class="mt-3 whitespace-pre-wrap text-sm text-muted">{{ entry.internal_note }}</p>
          </section>
        </div>
      </div>

      <!-- Transition -->
      <BaseModal
        :open="transitionOpen"
        :title="t('returns.transitionTitle')"
        @close="transitionOpen = false"
      >
        <div class="space-y-4">
          <BaseAlert v-if="transitionError" tone="danger" :title="t('error.title')">
            {{ transitionError }}
          </BaseAlert>

          <BaseSelect
            v-model="transitionStatus"
            :label="t('common.status')"
            :options="transitionOptions"
            :disabled="loadingTransitions"
          />

          <BaseTextarea v-model="transitionNote" :label="t('returns.note')" :rows="3" />

          <BaseTextarea
            v-if="isRejecting"
            v-model="rejectionReason"
            :label="t('returns.rejectionReason')"
            :rows="3"
            required
          />

          <BaseCheckbox
            v-if="isCompleting && refundable > 0"
            v-model="waiveRefund"
            :label="t('returns.waiveRefund')"
          />
        </div>

        <template #footer>
          <BaseButton variant="secondary" @click="transitionOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton
            :icon="CheckCircle2"
            :loading="transitioning"
            :disabled="transitionStatus === '' || (isRejecting && rejectionReason.trim() === '')"
            @click="submitTransition"
          >
            {{ t('action.save') }}
          </BaseButton>
        </template>
      </BaseModal>

      <!-- Inspection -->
      <BaseModal
        :open="inspectOpen"
        :title="t('returns.inspectTitle')"
        size="xl"
        @close="inspectOpen = false"
      >
        <div class="space-y-4">
          <p class="text-sm text-muted">{{ t('returns.inspectBody') }}</p>

          <BaseAlert v-if="inspectError" tone="danger" :title="t('error.title')">
            {{ inspectError }}
          </BaseAlert>

          <div v-for="line in inspectLines" :key="line.id" class="grid gap-3 border-b border-line pb-4 sm:grid-cols-3">
            <p class="text-sm font-medium text-ink sm:col-span-3">
              {{ items.find((item) => item.id === line.id)?.name ?? '—' }}
            </p>

            <BaseSelect
              v-model="line.condition"
              :label="t('returns.condition')"
              :options="conditionOptions"
            />

            <BaseSelect
              v-model="line.inventory_outcome"
              :label="t('returns.outcome')"
              :options="outcomeOptions"
            />

            <BaseInput
              :model-value="String(line.quantity)"
              type="number"
              min="0"
              :label="t('returns.inspectedQuantity')"
              @update:model-value="setInspectQuantity(line.id, $event)"
            />
          </div>

          <p class="text-caption text-subtle">{{ t('returns.conditionHint') }}</p>

          <BaseTextarea v-model="inspectNote" :label="t('returns.note')" :rows="3" />
        </div>

        <template #footer>
          <BaseButton variant="secondary" @click="inspectOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :icon="ClipboardCheck" :loading="inspecting" @click="submitInspection">
            {{ t('returns.inspectSubmit') }}
          </BaseButton>
        </template>
      </BaseModal>

      <!-- Refund -->
      <BaseModal :open="refundOpen" :title="t('returns.refundTitle')" @close="refundOpen = false">
        <div class="space-y-4">
          <BaseAlert v-if="refundError" tone="danger" :title="t('error.title')">
            {{ refundError }}
          </BaseAlert>

          <BaseInput
            v-model="refundAmount"
            type="number"
            step="0.01"
            min="0.01"
            :label="t('returns.refundAmount')"
            :hint="t('returns.refundAmountHint', { amount: formatCurrency(refundable, entry?.currency ?? '') })"
          />

          <BaseTextarea v-model="refundReason" :label="t('returns.refundReason')" :rows="3" />
        </div>

        <template #footer>
          <BaseButton variant="secondary" @click="refundOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :icon="Banknote" :loading="refunding" @click="submitRefund">
            {{ t('returns.refundSubmit') }}
          </BaseButton>
        </template>
      </BaseModal>
    </template>
  </div>
</template>
