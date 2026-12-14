<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, Plus, RefreshCw, Trash2, Wallet } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  createSettlementLine,
  deleteSettlementLine,
  fetchSettlement,
  updateSettlementLine,
  updateSettlementStatus,
} from '@/services/financeService'
import type { Settlement, SettlementLine, SettlementLinePayload, SettlementLineType } from '@/types/finance'
import { formatCurrency, formatDateTime } from '@/utils/format'
import { statusTone } from '@/utils/status'

/**
 * One provider settlement and its reconciliation lines.
 *
 * The service decides whether a line matched: a missing confirmed fee keeps it
 * pending, and a real difference is a discrepancy. The screen only sends the
 * evidence the merchant typed in.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()
const route = useRoute()

const settlementId = computed(() => Number(route.params.id))
const canManage = computed(() => auth.can('finance.manage'))

const settlement = ref<Settlement | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const statusOptions = computed(() => [
  { value: 'pending', label: t('status.settlement.pending') },
  { value: 'settled', label: t('status.settlement.settled') },
  { value: 'failed', label: t('status.settlement.failed') },
])

const typeOptions = computed(() => [
  { value: 'payment', label: t('settlements.lineType.payment') },
  { value: 'refund', label: t('settlements.lineType.refund') },
  { value: 'adjustment', label: t('settlements.lineType.adjustment') },
  { value: 'fee', label: t('settlements.lineType.fee') },
])

const columns = computed<TableColumn[]>(() => [
  { key: 'type', label: t('settlements.lineType') },
  { key: 'reference', label: t('settlements.lineReference') },
  { key: 'status', label: t('settlements.reconciliation'), width: '10rem' },
  { key: 'expected', label: t('settlements.expected'), align: 'end' },
  { key: 'fee', label: t('settlements.fee'), align: 'end' },
  { key: 'settled', label: t('settlements.settled'), align: 'end' },
  { key: 'difference', label: t('settlements.difference'), align: 'end' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '5rem' },
])

const statusOpen = ref(false)
const statusSaving = ref(false)
const statusError = ref<string | null>(null)
const statusForm = reactive({ status: 'pending', bank_reference: '', notes: '' })

const lineOpen = ref(false)
const lineSaving = ref(false)
const lineError = ref<string | null>(null)
const lineEditing = ref<SettlementLine | null>(null)
const lineForm = reactive({
  type: 'payment' as SettlementLineType,
  payment_id: '',
  payment_refund_id: '',
  expected_amount: '',
  settled_amount: '',
  note: '',
})

function friendlyError(caught: unknown): string {
  if (caught instanceof ApiError && caught.isNetworkError) return t('auth.networkError')
  if (caught instanceof ApiError && caught.message) return caught.message
  return t('error.title')
}

function money(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return formatCurrency(value, settlement.value?.currency ?? '')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    settlement.value = await fetchSettlement(settlementId.value)
  } catch (caught) {
    error.value = friendlyError(caught)
  } finally {
    loading.value = false
  }
}

function openStatus(): void {
  if (!settlement.value) return

  statusValue.value = settlement.value.status
  statusForm.bank_reference = settlement.value.bank_reference ?? ''
  statusForm.notes = settlement.value.notes ?? ''
  statusError.value = null
  statusOpen.value = true
}

const statusValue = ref('pending')

async function saveStatus(): Promise<void> {
  if (!settlement.value) return

  statusSaving.value = true
  statusError.value = null

  try {
    settlement.value = await updateSettlementStatus(settlement.value.id, {
      status: statusValue.value,
      bank_reference: statusForm.bank_reference.trim() || null,
      notes: statusForm.notes.trim() || null,
    })
    toast.success(t('settlements.statusUpdated'))
    statusOpen.value = false
  } catch (caught) {
    statusError.value = friendlyError(caught)
  } finally {
    statusSaving.value = false
  }
}

function openLine(line?: SettlementLine): void {
  lineEditing.value = line ?? null
  lineError.value = null
  lineForm.type = line?.type ?? 'payment'
  lineForm.payment_id = line?.payment_id ? String(line.payment_id) : ''
  lineForm.payment_refund_id = line?.payment_refund_id ? String(line.payment_refund_id) : ''
  lineForm.expected_amount = line?.expected_amount !== undefined ? String(line.expected_amount) : ''
  lineForm.settled_amount = line?.settled_amount !== null && line?.settled_amount !== undefined ? String(line.settled_amount) : ''
  lineForm.note = line?.note ?? ''
  lineOpen.value = true
}

async function saveLine(): Promise<void> {
  if (!settlement.value) return

  lineSaving.value = true
  lineError.value = null

  const payload: SettlementLinePayload = {
    type: lineForm.type,
    payment_id: lineForm.type === 'payment' ? Number(lineForm.payment_id) : null,
    payment_refund_id: lineForm.type === 'refund' ? Number(lineForm.payment_refund_id) : null,
    expected_amount: ['adjustment', 'fee'].includes(lineForm.type) && lineForm.expected_amount
      ? Number(lineForm.expected_amount)
      : null,
    settled_amount: lineForm.settled_amount ? Number(lineForm.settled_amount) : null,
    note: lineForm.note.trim() || null,
  }

  try {
    if (lineEditing.value) {
      await updateSettlementLine(settlement.value.id, lineEditing.value.id, payload)
      toast.success(t('settlements.lineUpdated'))
    } else {
      await createSettlementLine(settlement.value.id, payload)
      toast.success(t('settlements.lineCreated'))
    }

    lineOpen.value = false
    await load()
  } catch (caught) {
    lineError.value = friendlyError(caught)
  } finally {
    lineSaving.value = false
  }
}

async function removeLine(line: SettlementLine): Promise<void> {
  if (!settlement.value || !window.confirm(t('settlements.lineDeleteConfirm'))) return

  try {
    await deleteSettlementLine(settlement.value.id, line.id)
    toast.success(t('settlements.lineDeleted'))
    await load()
  } catch (caught) {
    toast.error(friendlyError(caught))
  }
}

watch(settlementId, () => void load())

onMounted(() => void load())
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="settlement?.provider_settlement_id || t('settlements.detailTitle')"
      :description="settlement ? formatDateTime(settlement.created_at) : undefined"
    >
      <template #actions>
        <BaseButton variant="secondary" :icon="ArrowLeft" to="/finance/settlements">
          {{ t('settlements.title') }}
        </BaseButton>
        <BaseButton v-if="settlement && canManage" variant="secondary" @click="openStatus">
          {{ t('settlements.changeStatus') }}
        </BaseButton>
        <BaseButton v-if="settlement && canManage" :icon="Plus" @click="openLine()">
          {{ t('settlements.addLine') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">{{ t('action.retry') }}</BaseButton>
      </div>
    </BaseAlert>

    <div v-if="loading && !settlement" class="surface p-5">
      <BaseSkeleton :rows="6" height="h-5" />
    </div>

    <template v-else-if="settlement">
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('common.status') }}</p>
          <div class="mt-2">
            <BaseBadge :tone="statusTone(settlement.status)" dot>{{ settlement.status_label }}</BaseBadge>
          </div>
        </div>
        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('settlements.gross') }}</p>
          <p class="mt-1 text-xl font-semibold tabular-nums text-ink">{{ money(settlement.gross_amount) }}</p>
        </div>
        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('settlements.fee') }}</p>
          <p class="mt-1 text-xl font-semibold tabular-nums text-ink">{{ money(settlement.fee_amount) }}</p>
        </div>
        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('settlements.net') }}</p>
          <p class="mt-1 text-xl font-semibold tabular-nums text-ink">{{ money(settlement.net_amount) }}</p>
        </div>
      </div>

      <div class="surface p-5">
        <h2 class="text-sm font-semibold text-ink">{{ t('settlements.reconciliation') }}</h2>
        <div class="mt-3 flex flex-wrap gap-4 text-sm">
          <span class="text-muted">{{ t('settlements.matched') }}: <strong class="text-ink">{{ settlement.line_totals.matched }}</strong></span>
          <span class="text-muted">{{ t('status.reconciliation.pending') }}: <strong class="text-ink">{{ settlement.line_totals.pending }}</strong></span>
          <span class="text-muted">{{ t('status.reconciliation.discrepancy') }}: <strong class="text-danger">{{ settlement.line_totals.discrepancy }}</strong></span>
          <span class="text-muted">{{ t('settlements.expectedNet') }}: <strong class="text-ink">{{ money(settlement.line_totals.expected_net_amount) }}</strong></span>
        </div>
        <p v-if="settlement.bank_reference" class="mt-3 text-caption text-subtle" dir="ltr">
          {{ settlement.bank_reference }}
        </p>
        <p v-if="settlement.notes" class="mt-2 whitespace-pre-line text-small text-muted">{{ settlement.notes }}</p>
      </div>

      <div class="surface overflow-hidden">
        <BaseTable :columns="columns" :loading="loading" :rows="settlement.lines ?? []">
          <tr v-for="line in settlement.lines ?? []" :key="line.id">
            <td class="whitespace-nowrap px-4 py-3 text-muted">{{ line.type_label }}</td>
            <td class="px-4 py-3 text-muted" dir="ltr">
              <span v-if="line.order_number">{{ line.order_number }}</span>
              <span v-else-if="line.payment_id">#{{ line.payment_id }}</span>
              <span v-else-if="line.payment_refund_id">#{{ line.payment_refund_id }}</span>
              <span v-else>—</span>
            </td>
            <td class="px-4 py-3">
              <BaseBadge :tone="statusTone(line.reconciliation_status)" dot>
                {{ line.reconciliation_status_label }}
              </BaseBadge>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-end tabular-nums text-muted">{{ money(line.expected_amount) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-end tabular-nums text-muted">{{ money(line.fee_amount) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-end tabular-nums text-ink">{{ money(line.settled_amount) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-end font-medium tabular-nums" :class="line.difference && line.difference !== 0 ? 'text-danger' : 'text-ink'">
              {{ money(line.difference) }}
            </td>
            <td class="px-4 py-3">
              <div v-if="canManage" class="flex justify-end gap-1">
                <BaseButton size="sm" variant="ghost" @click="openLine(line)">{{ t('action.edit') }}</BaseButton>
                <BaseButton size="sm" variant="ghost" :icon="Trash2" @click="removeLine(line)">{{ t('action.delete') }}</BaseButton>
              </div>
            </td>
          </tr>

          <template #empty>
            <div class="flex flex-col items-center gap-2 py-10 text-center">
              <Wallet class="size-8 text-subtle" />
              <p class="text-sm font-medium text-ink">{{ t('settlements.noLinesTitle') }}</p>
              <p class="max-w-sm text-small text-muted">{{ t('settlements.noLinesBody') }}</p>
            </div>
          </template>
        </BaseTable>
      </div>
    </template>

    <BaseModal :open="statusOpen" :title="t('settlements.changeStatus')" @close="statusOpen = false">
      <div class="space-y-4">
        <BaseAlert v-if="statusError" tone="danger" :title="t('error.title')">{{ statusError }}</BaseAlert>
        <BaseSelect v-model="statusValue" :label="t('common.status')" :options="statusOptions" />
        <BaseInput v-model="statusForm.bank_reference" :label="t('settlements.bankReference')" />
        <BaseTextarea v-model="statusForm.notes" :label="t('settlements.notes')" :rows="3" />
        <div class="flex justify-end gap-2">
          <BaseButton variant="secondary" @click="statusOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :loading="statusSaving" @click="saveStatus">{{ t('action.save') }}</BaseButton>
        </div>
      </div>
    </BaseModal>

    <BaseModal :open="lineOpen" :title="lineEditing ? t('settlements.editLine') : t('settlements.addLine')" size="lg" @close="lineOpen = false">
      <div class="space-y-4">
        <BaseAlert v-if="lineError" tone="danger" :title="t('error.title')">{{ lineError }}</BaseAlert>
        <p class="text-sm text-muted">{{ t('settlements.lineHint') }}</p>

        <BaseSelect v-model="lineForm.type" :label="t('settlements.lineType')" :options="typeOptions" />

        <BaseInput
          v-if="lineForm.type === 'payment'"
          v-model="lineForm.payment_id"
          type="number"
          min="1"
          :label="t('settlements.paymentId')"
          dir="ltr"
        />
        <BaseInput
          v-if="lineForm.type === 'refund'"
          v-model="lineForm.payment_refund_id"
          type="number"
          min="1"
          :label="t('settlements.refundId')"
          dir="ltr"
        />
        <BaseInput
          v-if="lineForm.type === 'adjustment' || lineForm.type === 'fee'"
          v-model="lineForm.expected_amount"
          type="number"
          step="0.01"
          min="0"
          :label="t('settlements.expected')"
        />

        <BaseInput v-model="lineForm.settled_amount" type="number" step="0.01" :label="t('settlements.settled')" />
        <BaseTextarea v-model="lineForm.note" :label="t('settlements.notes')" :rows="2" />

        <div class="flex justify-end gap-2">
          <BaseButton variant="secondary" @click="lineOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :loading="lineSaving" @click="saveLine">{{ t('action.save') }}</BaseButton>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
