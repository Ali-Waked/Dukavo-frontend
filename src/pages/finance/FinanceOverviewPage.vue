<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { CircleDollarSign, FileText, RefreshCw, Wallet } from '@/components/icons'
import MerchantStoreSelector from '@/components/storefront/MerchantStoreSelector.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useMerchantStore } from '@/composables/useMerchantStore'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchFinanceSettings, fetchFinanceSummary, updateFinanceSettings } from '@/services/financeService'
import type { FinanceSettings, FinanceSummary } from '@/types/finance'
import { formatCurrency, formatDate, formatPercent } from '@/utils/format'

/**
 * Single-currency cash and settlement overview.
 *
 * `provider_net` and `bank_received` are different questions and are shown side
 * by side, never added. The currency comes from the selected store because this
 * endpoint deliberately does not convert.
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

const today = new Date()
const start = new Date(today.getFullYear(), today.getMonth(), 1)

const form = reactive({
  from: formatDate(start),
  until: formatDate(today),
  currency: '',
})

const summary = ref<FinanceSummary | null>(null)
const settings = ref<FinanceSettings | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const savingSettings = ref(false)

function friendlyError(caught: unknown): string {
  if (caught instanceof ApiError && caught.isNetworkError) return t('auth.networkError')
  if (caught instanceof ApiError && caught.message) return caught.message
  return t('error.title')
}

function money(value: number | null | undefined): string {
  if (value === null || value === undefined) return t('profit.notAvailable')
  return formatCurrency(value, form.currency || selectedStore.value?.currency || '')
}

function percentage(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : formatPercent(value)
}

async function load(): Promise<void> {
  if (!selectedId.value) return

  loading.value = true
  error.value = null

  try {
    const [summaryResult, settingsResult] = await Promise.all([
      fetchFinanceSummary(selectedId.value, {
        currency: form.currency,
        from: form.from,
        until: form.until,
      }),
      fetchFinanceSettings(selectedId.value),
    ])

    summary.value = summaryResult
    settings.value = settingsResult.settings
  } catch (caught) {
    error.value = friendlyError(caught)
  } finally {
    loading.value = false
  }
}

async function toggleApproval(value: boolean): Promise<void> {
  if (!selectedId.value || !settings.value) return

  savingSettings.value = true

  try {
    const result = await updateFinanceSettings(selectedId.value, {
      expenses_require_approval: value,
    })
    settings.value = result.settings
    toast.success(t('finance.settingsSaved'))
  } catch (caught) {
    toast.error(friendlyError(caught))
  } finally {
    savingSettings.value = false
  }
}

watch(
  () => selectedId.value,
  () => {
    form.currency = selectedStore.value?.currency ?? ''
    void load()
  },
)


onMounted(async () => {
  await loadStores()
  form.currency = selectedStore.value?.currency ?? ''
  await load()
})

const expenseShare = computed(() => {
  if (!summary.value || summary.value.expenses.approved_total <= 0) return null

  return summary.value.expenses.by_kind.map((row) => ({
    ...row,
    share: (row.total / summary.value!.expenses.approved_total) * 100,
  }))
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('finance.title')" :description="t('finance.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="FileText" to="/finance/expenses">
          {{ t('expenses.title') }}
        </BaseButton>
        <BaseButton variant="secondary" :icon="Wallet" to="/finance/settlements">
          {{ t('settlements.title') }}
        </BaseButton>
      </template>
    </PageHeader>

    <MerchantStoreSelector
      v-model="selectedId"
      :stores="stores"
      :loading="storesLoading"
      :hint="t('finance.storeHint')"
    />

    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput v-model="form.from" type="date" :label="t('finance.from')" />
      <BaseInput v-model="form.until" type="date" :label="t('finance.until')" />
      <BaseButton :icon="RefreshCw" :loading="loading" @click="load">
        {{ t('action.refresh') }}
      </BaseButton>
    </div>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div v-if="loading && !summary" class="surface p-5">
      <BaseSkeleton :rows="6" height="h-5" />
    </div>

    <BaseEmptyState
      v-else-if="!summary && !error"
      :title="t('finance.emptyTitle')"
      :description="t('finance.emptyBody')"
      :icon="CircleDollarSign"
    />

    <template v-else-if="summary">
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('finance.providerNet') }}</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums text-ink">{{ money(summary.provider_net) }}</p>
          <p class="mt-1 text-caption text-subtle">{{ t('finance.providerNetHint') }}</p>
        </div>

        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('finance.bankReceived') }}</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums text-ink">{{ money(summary.bank_received) }}</p>
          <p class="mt-1 text-caption text-subtle">{{ t('finance.bankReceivedHint') }}</p>
        </div>

        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('finance.captured') }}</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums text-ink">{{ money(summary.payments.captured_total) }}</p>
          <p class="mt-1 text-caption text-subtle">
            {{ t('finance.countValue', { count: summary.payments.captured_count }) }}
          </p>
        </div>

        <div class="surface p-5">
          <p class="text-caption text-muted">{{ t('finance.refunds') }}</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums text-ink">{{ money(summary.refunds.total) }}</p>
          <p class="mt-1 text-caption text-subtle">
            {{ t('finance.countValue', { count: summary.refunds.count }) }}
          </p>
        </div>
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        <div class="surface p-5">
          <h2 class="text-sm font-semibold text-ink">{{ t('finance.fees') }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('finance.feeConfirmed') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.fees.confirmed_total) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('finance.feeEstimated') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.fees.estimated_total) }}</dd>
            </div>
          </dl>
          <p class="mt-3 text-caption text-subtle">{{ t('finance.feesHint') }}</p>
        </div>

        <div class="surface p-5">
          <h2 class="text-sm font-semibold text-ink">{{ t('finance.expenses') }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('finance.expenseApproved') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.expenses.approved_total) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('finance.expensePending') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.expenses.pending_total) }}</dd>
            </div>
          </dl>

          <ul v-if="expenseShare && expenseShare.length" class="mt-3 space-y-1.5 text-caption">
            <li v-for="row in expenseShare" :key="row.kind" class="flex items-center justify-between gap-3">
              <span class="text-muted">{{ t(`finance.kind.${row.kind}`) }}</span>
              <span class="tabular-nums text-ink">{{ percentage(row.share) }}</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        <div class="surface p-5">
          <h2 class="text-sm font-semibold text-ink">{{ t('finance.settlements') }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('status.settlement.pending') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.settlements.pending_total) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('status.settlement.settled') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.settlements.settled_total) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('status.settlement.failed') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.settlements.failed_total) }}</dd>
            </div>
          </dl>
        </div>

        <div class="surface p-5">
          <h2 class="text-sm font-semibold text-ink">{{ t('finance.payouts') }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('status.payout.pending') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.payouts.pending_total) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('status.payout.paid') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.payouts.paid_total) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted">{{ t('status.payout.failed') }}</dt>
              <dd class="font-medium tabular-nums text-ink">{{ money(summary.payouts.failed_total) }}</dd>
            </div>
          </dl>
          <BaseButton class="mt-4" size="sm" variant="secondary" to="/finance/payouts">
            {{ t('payouts.title') }}
          </BaseButton>
        </div>
      </div>

      <div class="surface p-5">
        <BaseSwitch
          :model-value="settings?.expenses_require_approval ?? false"
          :disabled="!canManage || savingSettings"
          :label="t('finance.requireApproval')"
          :hint="t('finance.requireApprovalHint')"
          @update:model-value="toggleApproval"
        />
        <p class="mt-3 text-caption text-subtle">{{ t('finance.currencyNote', { currency: summary.currency }) }}</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <RouterLink class="btn-secondary" to="/finance/expenses">{{ t('expenses.title') }}</RouterLink>
        <RouterLink class="btn-secondary" to="/finance/settlements">{{ t('settlements.title') }}</RouterLink>
        <RouterLink class="btn-secondary" to="/finance/payouts">{{ t('payouts.title') }}</RouterLink>
      </div>
    </template>
  </div>
</template>
