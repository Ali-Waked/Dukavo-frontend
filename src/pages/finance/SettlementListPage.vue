<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Eye, ListFilter, Plus, RefreshCw, Wallet } from '@/components/icons'
import MerchantStoreSelector from '@/components/storefront/MerchantStoreSelector.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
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
import { createSettlement, fetchSettlements } from '@/services/financeService'
import type { Settlement, SettlementPayload, SettlementStatus } from '@/types/finance'
import type { Paginated } from '@/types/api'
import { formatCurrency, formatDateTime } from '@/utils/format'
import { statusTone } from '@/utils/status'

/**
 * Provider settlement batches recorded from statements.
 *
 * A settlement row is a statement the merchant typed in, not an instruction to
 * a bank. Lines are matched on the detail page, where a real difference stays
 * visible as a discrepancy instead of being adjusted away.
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

const rows = ref<Settlement[]>([])
const meta = ref<Paginated<Settlement>['meta'] | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

const statusOptions = computed(() => [
  { value: '', label: t('filter.anyStatus') },
  { value: 'pending', label: t('status.settlement.pending') },
  { value: 'settled', label: t('status.settlement.settled') },
  { value: 'failed', label: t('status.settlement.failed') },
])

const columns = computed<TableColumn[]>(() => [
  { key: 'reference', label: t('settlements.reference') },
  { key: 'created', label: t('settlements.recorded') },
  { key: 'status', label: t('common.status'), width: '9rem' },
  { key: 'gross', label: t('settlements.gross'), align: 'end' },
  { key: 'net', label: t('settlements.net'), align: 'end' },
  { key: 'lines', label: t('settlements.linesSummary'), align: 'center', width: '9rem' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const createOpen = ref(false)
const saving = ref(false)
const createError = ref<string | null>(null)

const form = reactive({
  provider_settlement_id: '',
  gross_amount: '',
  fee_amount: '',
  currency: '',
  bank_reference: '',
  notes: '',
})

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
    const result = await fetchSettlements(selectedId.value, {
      page: page.value,
      per_page: PER_PAGE,
      status: status.value ? (status.value as SettlementStatus) : undefined,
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
  form.provider_settlement_id = ''
  form.gross_amount = ''
  form.fee_amount = ''
  form.currency = selectedStore.value?.currency ?? ''
  form.bank_reference = ''
  form.notes = ''
  createOpen.value = true
}

async function save(): Promise<void> {
  if (!selectedId.value) return

  saving.value = true
  createError.value = null

  const payload: SettlementPayload = {
    provider_settlement_id: form.provider_settlement_id.trim() || null,
    gross_amount: Number(form.gross_amount),
    fee_amount: form.fee_amount ? Number(form.fee_amount) : 0,
    currency: form.currency.toUpperCase(),
    bank_reference: form.bank_reference.trim() || null,
    notes: form.notes.trim() || null,
  }

  try {
    await createSettlement(selectedId.value, payload)
    toast.success(t('settlements.created'))
    createOpen.value = false
    await load()
  } catch (caught) {
    createError.value = friendlyError(caught)
  } finally {
    saving.value = false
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
    <PageHeader :title="t('settlements.title')" :description="t('settlements.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" to="/finance/payouts">{{ t('payouts.title') }}</BaseButton>
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">
          {{ t('settlements.add') }}
        </BaseButton>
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
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseSelect v-model="status" class="w-48" :label="t('common.status')" :options="statusOptions" />
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="settlement in rows" :key="settlement.id">
          <td class="px-4 py-3">
            <RouterLink
              :to="{ name: 'finance.settlements.show', params: { id: settlement.id } }"
              dir="ltr"
              class="block max-w-max whitespace-nowrap rounded-md font-medium text-ink [unicode-bidi:isolate] hover:text-brand-ink"
            >
              {{ settlement.provider_settlement_id || `#${settlement.id}` }}
            </RouterLink>
            <span v-if="settlement.provider" class="mt-0.5 block text-caption text-subtle">
              {{ settlement.provider.name }}
            </span>
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-muted">
            {{ formatDateTime(settlement.created_at) }}
          </td>
          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(settlement.status)" dot>{{ settlement.status_label }}</BaseBadge>
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-end tabular-nums text-muted">
            {{ formatCurrency(settlement.gross_amount, settlement.currency) }}
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-end font-medium tabular-nums text-ink">
            {{ formatCurrency(settlement.net_amount, settlement.currency) }}
          </td>
          <td class="px-4 py-3 text-center text-caption">
            <span class="text-ink">{{ settlement.line_totals.matched }}</span>
            <span class="text-subtle"> · {{ settlement.line_totals.pending }} · </span>
            <span class="text-danger">{{ settlement.line_totals.discrepancy }}</span>
          </td>
          <td class="px-4 py-3">
            <div class="flex justify-end">
              <BaseButton
                size="sm"
                variant="ghost"
                :icon="Eye"
                :to="{ name: 'finance.settlements.show', params: { id: settlement.id } }"
              >
                {{ t('action.view') }}
              </BaseButton>
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            v-if="rows.length === 0 && status"
            :title="t('settlements.emptyFilterTitle')"
            :description="t('settlements.emptyFilterBody')"
            :icon="ListFilter"
          >
            <template #action>
              <BaseButton variant="secondary" @click="status = ''">{{ t('action.clearAll') }}</BaseButton>
            </template>
          </BaseEmptyState>
          <BaseEmptyState
            v-else-if="rows.length === 0"
            :title="t('settlements.emptyTitle')"
            :description="t('settlements.emptyBody')"
            :icon="Wallet"
          />
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>

    <BaseModal :open="createOpen" :title="t('settlements.add')" size="lg" @close="createOpen = false">
      <div class="space-y-4">
        <BaseAlert v-if="createError" tone="danger" :title="t('error.title')">{{ createError }}</BaseAlert>
        <p class="text-sm text-muted">{{ t('settlements.addHint') }}</p>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="form.provider_settlement_id" :label="t('settlements.reference')" dir="ltr" />
          <BaseInput v-model="form.currency" :label="t('finance.currency')" maxlength="3" dir="ltr" required />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="form.gross_amount" type="number" step="0.01" min="0" :label="t('settlements.gross')" required />
          <BaseInput v-model="form.fee_amount" type="number" step="0.01" min="0" :label="t('settlements.fee')" />
        </div>

        <BaseInput v-model="form.bank_reference" :label="t('settlements.bankReference')" />
        <BaseTextarea v-model="form.notes" :label="t('settlements.notes')" :rows="3" />

        <div class="flex justify-end gap-2">
          <BaseButton variant="secondary" @click="createOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :loading="saving" @click="save">{{ t('action.save') }}</BaseButton>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
