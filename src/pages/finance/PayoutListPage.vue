<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Banknote, Check, ListFilter, Plus, RefreshCw, X } from '@/components/icons'
import MerchantStoreSelector from '@/components/storefront/MerchantStoreSelector.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useMerchantStore } from '@/composables/useMerchantStore'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { createPayout, fetchPayouts, updatePayoutStatus } from '@/services/financeService'
import type { Payout, PayoutPayload, PayoutStatus } from '@/types/finance'
import type { Paginated } from '@/types/api'
import { formatCurrency, formatDateTime } from '@/utils/format'
import { statusTone } from '@/utils/status'

/**
 * Provider-to-bank transfers recorded from a transfer report.
 *
 * Dukavo never instructs the bank. A payout moves through explicit status
 * actions so its history names who marked it paid or failed.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const {
  stores,
  selectedId,
  selectedStore,
  loading: storesLoading,
  load: loadStores,
} = useMerchantStore()

const canManage = computed(() => auth.can('finance.manage'))

const PER_PAGE = 15

const status = ref('')
const page = ref(1)

const rows = ref<Payout[]>([])
const meta = ref<Paginated<Payout>['meta'] | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

const statusOptions = computed(() => [
  { value: '', label: t('filter.anyStatus') },
  { value: 'pending', label: t('status.payout.pending') },
  { value: 'paid', label: t('status.payout.paid') },
  { value: 'failed', label: t('status.payout.failed') },
])

const columns = computed<TableColumn[]>(() => [
  { key: 'reference', label: t('payouts.reference') },
  { key: 'recorded', label: t('payouts.recorded') },
  { key: 'status', label: t('common.status'), width: '9rem' },
  { key: 'amount', label: t('payouts.amount'), align: 'end' },
  { key: 'paidAt', label: t('payouts.paidAt') },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const createOpen = ref(false)
const saving = ref(false)
const createError = ref<string | null>(null)

const form = reactive({
  settlement_id: '',
  provider_payout_id: '',
  amount: '',
  currency: '',
  bank_reference: '',
  notes: '',
})

const statusOpen = ref(false)
const statusSaving = ref(false)
const statusError = ref<string | null>(null)
const statusTarget = ref<Payout | null>(null)
const statusValue = ref('pending')
const statusForm = reactive({ bank_reference: '', failure_reason: '', notes: '' })

let requestId = 0

function friendlyError(caught: unknown): string {
  if (caught instanceof ApiError && caught.isNetworkError) return t('auth.networkError')
  if (caught instanceof ApiError && caught.message) return caught.message
  return t('error.title')
}

async function load(): Promise<void> {
  if (!selectedId.value) return

  const id = ++requestId
  loading.value = true
  error.value = null

  try {
    const result = await fetchPayouts(selectedId.value, {
      page: page.value,
      per_page: PER_PAGE,
      status: status.value ? (status.value as PayoutStatus) : undefined,
    })

    if (id !== requestId) return
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    if (id !== requestId) return
    error.value = friendlyError(caught)
  } finally {
    if (id === requestId) loading.value = false
  }
}

function openCreate(): void {
  createError.value = null
  form.settlement_id = ''
  form.provider_payout_id = ''
  form.amount = ''
  form.currency = selectedStore.value?.currency ?? ''
  form.bank_reference = ''
  form.notes = ''
  createOpen.value = true
}

async function save(): Promise<void> {
  if (!selectedId.value) return

  saving.value = true
  createError.value = null

  const payload: PayoutPayload = {
    settlement_id: form.settlement_id ? Number(form.settlement_id) : null,
    provider_payout_id: form.provider_payout_id.trim() || null,
    amount: Number(form.amount),
    currency: form.currency.toUpperCase(),
    bank_reference: form.bank_reference.trim() || null,
    notes: form.notes.trim() || null,
  }

  try {
    await createPayout(selectedId.value, payload)
    toast.success(t('payouts.created'))
    createOpen.value = false
    await load()
  } catch (caught) {
    createError.value = friendlyError(caught)
  } finally {
    saving.value = false
  }
}

function openStatus(payout: Payout, next: string): void {
  statusTarget.value = payout
  statusValue.value = next
  statusForm.bank_reference = payout.bank_reference ?? ''
  statusForm.failure_reason = payout.failure_reason ?? ''
  statusForm.notes = payout.notes ?? ''
  statusError.value = null
  statusOpen.value = true
}

async function saveStatus(): Promise<void> {
  if (!statusTarget.value) return

  statusSaving.value = true
  statusError.value = null

  try {
    await updatePayoutStatus(statusTarget.value.id, {
      status: statusValue.value,
      bank_reference: statusForm.bank_reference.trim() || null,
      failure_reason: statusForm.failure_reason.trim() || null,
      notes: statusForm.notes.trim() || null,
    })
    toast.success(t('payouts.statusUpdated'))
    statusOpen.value = false
    await load()
  } catch (caught) {
    statusError.value = friendlyError(caught)
  } finally {
    statusSaving.value = false
  }
}

watch(status, () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

watch(selectedId, () => {
  page.value = 1
  void load()
})

onMounted(async () => {
  await loadStores()
  await load()
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('payouts.title')" :description="t('payouts.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" to="/finance/settlements">{{ t('settlements.title') }}</BaseButton>
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">{{ t('payouts.add') }}</BaseButton>
      </template>
    </PageHeader>

    <MerchantStoreSelector
      v-model="selectedId"
      :stores="stores"
      :loading="storesLoading"
      :hint="t('finance.storeHint')"
    />

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">{{ t('action.retry') }}</BaseButton>
      </div>
    </BaseAlert>

    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseSelect v-model="status" class="w-48" :label="t('common.status')" :options="statusOptions" />
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="payout in rows" :key="payout.id">
          <td class="px-4 py-3">
            <span class="block font-medium text-ink" dir="ltr">{{ payout.provider_payout_id || `#${payout.id}` }}</span>
            <span v-if="payout.settlement_id" class="mt-0.5 block text-caption text-subtle">
              {{ t('payouts.settlement', { id: payout.settlement_id }) }}
            </span>
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-muted">{{ formatDateTime(payout.created_at) }}</td>
          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(payout.status)" dot>{{ payout.status_label }}</BaseBadge>
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-end font-medium tabular-nums text-ink">
            {{ formatCurrency(payout.amount, payout.currency) }}
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-muted">
            {{ payout.paid_at ? formatDateTime(payout.paid_at) : '—' }}
          </td>
          <td class="px-4 py-3">
            <div class="flex justify-end">
              <BaseDropdown v-if="canManage && payout.status === 'pending'" align="end">
                <template #trigger>
                  <span class="btn-icon" role="button" :aria-label="t('action.moreActions')">
                    <Check class="size-4" />
                  </span>
                </template>
                <template #default="{ close }">
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openStatus(payout, 'paid')"
                  >
                    <Check class="size-4 text-muted" />
                    {{ t('payouts.markPaid') }}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm text-danger transition hover:bg-surface-2"
                    @click="close(); openStatus(payout, 'failed')"
                  >
                    <X class="size-4" />
                    {{ t('payouts.markFailed') }}
                  </button>
                </template>
              </BaseDropdown>
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            v-if="rows.length === 0 && status"
            :title="t('payouts.emptyFilterTitle')"
            :description="t('payouts.emptyFilterBody')"
            :icon="ListFilter"
          >
            <template #action>
              <BaseButton variant="secondary" @click="status = ''">{{ t('action.clearAll') }}</BaseButton>
            </template>
          </BaseEmptyState>
          <BaseEmptyState
            v-else-if="rows.length === 0"
            :title="t('payouts.emptyTitle')"
            :description="t('payouts.emptyBody')"
            :icon="Banknote"
          />
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>

    <BaseModal :open="createOpen" :title="t('payouts.add')" size="lg" @close="createOpen = false">
      <div class="space-y-4">
        <BaseAlert v-if="createError" tone="danger" :title="t('error.title')">{{ createError }}</BaseAlert>
        <p class="text-sm text-muted">{{ t('payouts.addHint') }}</p>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="form.provider_payout_id" :label="t('payouts.reference')" dir="ltr" />
          <BaseInput v-model="form.settlement_id" type="number" min="1" :label="t('payouts.settlementId')" dir="ltr" />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="form.amount" type="number" step="0.01" min="0.01" :label="t('payouts.amount')" required />
          <BaseInput v-model="form.currency" :label="t('finance.currency')" maxlength="3" dir="ltr" required />
        </div>

        <BaseInput v-model="form.bank_reference" :label="t('settlements.bankReference')" />
        <BaseTextarea v-model="form.notes" :label="t('settlements.notes')" :rows="3" />

        <div class="flex justify-end gap-2">
          <BaseButton variant="secondary" @click="createOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :loading="saving" @click="save">{{ t('action.save') }}</BaseButton>
        </div>
      </div>
    </BaseModal>

    <BaseModal :open="statusOpen" :title="t('payouts.changeStatus')" @close="statusOpen = false">
      <div class="space-y-4">
        <BaseAlert v-if="statusError" tone="danger" :title="t('error.title')">{{ statusError }}</BaseAlert>
        <BaseSelect v-model="statusValue" :label="t('common.status')" :options="statusOptions.slice(1)" />
        <BaseInput v-model="statusForm.bank_reference" :label="t('settlements.bankReference')" />
        <BaseTextarea
          v-if="statusValue === 'failed'"
          v-model="statusForm.failure_reason"
          :label="t('payouts.failureReason')"
          :rows="2"
        />
        <BaseTextarea v-model="statusForm.notes" :label="t('settlements.notes')" :rows="2" />
        <div class="flex justify-end gap-2">
          <BaseButton variant="secondary" @click="statusOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :loading="statusSaving" @click="saveStatus">{{ t('action.save') }}</BaseButton>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
