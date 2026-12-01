<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Download, RefreshCw } from '@/components/icons'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import type { SelectOption } from '@/components/ui/selectTypes'
import {
  exportPlatformConnectUsage,
  exportTenantConnectUsage,
  fetchPlatformConnectUsage,
  fetchTenantConnectUsage,
} from '@/services/connectService'
import { formatCurrency, formatDateTime, formatNumber } from '@/utils/format'
import type {
  ConnectUsageBreakdown,
  ConnectUsagePeriod,
  ConnectUsageQuery,
  ConnectUsageStatus,
  ConnectUsageSummary,
} from '@/types/connect'

/**
 * Read-only Connect usage ledger.
 *
 * The server owns every number in this report. The filters only narrow a
 * server-resolved scope: the merchant endpoint fixes the tenant from the
 * authenticated request, while the platform endpoint is the sole surface that
 * may narrow by tenant id. Nothing here accepts a price, quantity or cost.
 */
const props = defineProps<{ mode: 'tenant' | 'platform' }>()

const { t } = useI18n()

const loading = ref(false)
const exporting = ref(false)
const loadError = ref<string | null>(null)
const validationError = ref<string | null>(null)
const summary = ref<ConnectUsageSummary | null>(null)

const period = ref<string>('30d')
const from = ref('')
const to = ref('')
const tenantId = ref('')
const storeId = ref('')
const provider = ref('')
const operation = ref('')
const channel = ref('')
const status = ref('')

const isPlatform = computed(() => props.mode === 'platform')

const periodOptions = computed<SelectOption[]>(() => [
  { value: '7d', label: t('connect.usage.period.7d') },
  { value: '30d', label: t('connect.usage.period.30d') },
  { value: '90d', label: t('connect.usage.period.90d') },
  { value: 'custom', label: t('connect.usage.period.custom') },
])

const statusOptions = computed<SelectOption[]>(() => [
  { value: '', label: t('connect.usage.allStatuses') },
  { value: 'success', label: t('connect.usage.status.success') },
  { value: 'failed', label: t('connect.usage.status.failed') },
  { value: 'partial', label: t('connect.usage.status.partial') },
  { value: 'pending', label: t('connect.usage.status.pending') },
])

const maxDailyEvents = computed(() =>
  Math.max(1, ...(summary.value?.daily ?? []).map((day) => day.events)),
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function optionalId(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') {
    return null
  }

  const parsed = Number(trimmed)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

function validate(): boolean {
  validationError.value = null

  if (storeId.value.trim() !== '' && optionalId(storeId.value) === null) {
    validationError.value = t('connect.usage.invalidId')
    return false
  }

  if (isPlatform.value && tenantId.value.trim() !== '' && optionalId(tenantId.value) === null) {
    validationError.value = t('connect.usage.invalidId')
    return false
  }

  if (period.value === 'custom') {
    if (from.value === '' || to.value === '' || from.value > to.value) {
      validationError.value = t('connect.usage.invalidDates')
      return false
    }
  }

  return true
}

function buildQuery(): ConnectUsageQuery {
  const query: ConnectUsageQuery = { period: period.value as ConnectUsagePeriod }

  if (period.value === 'custom') {
    query.from = from.value
    query.to = to.value
  }

  const store = optionalId(storeId.value)
  if (store !== null) {
    query.store_id = store
  }

  /* A workspace never sends a tenant id; the server fixes it from the session. */
  if (isPlatform.value) {
    const tenant = optionalId(tenantId.value)
    if (tenant !== null) {
      query.tenant_id = tenant
    }
  }

  const text = (value: string): string | undefined => {
    const trimmed = value.trim()
    return trimmed === '' ? undefined : trimmed
  }

  query.provider = text(provider.value)
  query.operation = text(operation.value)
  query.channel = text(channel.value)
  query.status = text(status.value) as ConnectUsageStatus | undefined

  return query
}

async function load(): Promise<void> {
  if (!validate()) {
    return
  }

  loading.value = true
  loadError.value = null

  try {
    summary.value = isPlatform.value
      ? await fetchPlatformConnectUsage(buildQuery())
      : await fetchTenantConnectUsage(buildQuery())
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function download(): Promise<void> {
  if (!validate() || exporting.value) {
    return
  }

  exporting.value = true
  loadError.value = null

  try {
    const result = isPlatform.value
      ? await exportPlatformConnectUsage(buildQuery())
      : await exportTenantConnectUsage(buildQuery())
    const url = window.URL.createObjectURL(result.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = result.filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    exporting.value = false
  }
}

function resetFilters(): void {
  period.value = '30d'
  from.value = ''
  to.value = ''
  tenantId.value = ''
  storeId.value = ''
  provider.value = ''
  operation.value = ''
  channel.value = ''
  status.value = ''
  validationError.value = null
  void load()
}

function usd(value: number | null | undefined): string {
  return formatCurrency(value ?? 0, 'USD', { decimals: 4 })
}

function statusTone(value: string): BadgeTone {
  if (value === 'success') {
    return 'success'
  }
  if (value === 'failed') {
    return 'danger'
  }
  if (value === 'partial') {
    return 'warning'
  }
  if (value === 'pending') {
    return 'info'
  }

  return 'neutral'
}

function statusLabel(value: string): string {
  return value in { success: true, failed: true, partial: true, pending: true }
    ? t(`connect.usage.status.${value}` as 'connect.usage.status.success')
    : value
}

function costKindLabel(value: string): string {
  if (value === 'estimate') {
    return t('connect.usage.cost.estimate')
  }
  if (value === 'actual') {
    return t('connect.usage.cost.actual')
  }
  if (value === 'unknown') {
    return t('connect.usage.cost.unknown')
  }

  return value
}

function breakdownLabel(row: ConnectUsageBreakdown): string {
  if (row.provider !== undefined) {
    return row.provider
  }
  if (row.operation !== undefined) {
    return row.operation
  }
  if (row.unit !== undefined) {
    return row.unit
  }
  if (row.tenant_name !== undefined) {
    return `${row.tenant_name} (#${row.tenant_id})`
  }
  if (row.store_id !== undefined) {
    return t('connect.usage.storeNumber', { id: row.store_id })
  }

  return ''
}

function dailyWidth(events: number): string {
  return `${Math.round((events / maxDailyEvents.value) * 100)}%`
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="isPlatform ? t('connect.platformUsage.title') : t('connect.usage.title')"
      :description="isPlatform ? t('connect.platformUsage.subtitle') : t('connect.usage.subtitle')"
    >
      <template #actions>
        <BaseButton
          variant="secondary"
          :icon="RefreshCw"
          :loading="loading"
          @click="load"
        >
          {{ t('connect.usage.refresh') }}
        </BaseButton>
        <BaseButton
          variant="secondary"
          :icon="Download"
          :loading="exporting"
          :disabled="loading"
          @click="download"
        >
          {{ t('connect.usage.export') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert tone="info">
      {{ t('connect.usage.estimateNotice') }}
    </BaseAlert>

    <BaseAlert v-if="loadError" tone="danger">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert v-if="validationError" tone="warning">
      {{ validationError }}
    </BaseAlert>

    <section class="panel space-y-4 p-4" :aria-label="t('connect.usage.filters')">
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <BaseSelect
          v-model="period"
          :label="t('connect.usage.period.label')"
          :options="periodOptions"
        />
        <BaseInput
          v-if="isPlatform"
          v-model="tenantId"
          type="number"
          :label="t('connect.usage.tenantId')"
          placeholder=" "
        />
        <BaseInput
          v-model="storeId"
          type="number"
          :label="t('connect.usage.storeId')"
          placeholder=" "
        />
        <BaseSelect
          v-model="status"
          :label="t('connect.usage.status.label')"
          :options="statusOptions"
        />
        <BaseInput
          v-if="period === 'custom'"
          v-model="from"
          type="date"
          :label="t('connect.usage.from')"
          placeholder=" "
        />
        <BaseInput
          v-if="period === 'custom'"
          v-model="to"
          type="date"
          :label="t('connect.usage.to')"
          placeholder=" "
        />
        <BaseInput
          v-model="provider"
          :label="t('connect.usage.provider')"
          placeholder=" "
        />
        <BaseInput
          v-model="operation"
          :label="t('connect.usage.operation')"
          placeholder=" "
        />
        <BaseInput
          v-model="channel"
          :label="t('connect.usage.channel')"
          placeholder=" "
        />
      </div>
      <div class="flex justify-end">
        <BaseButton variant="ghost" @click="resetFilters">
          {{ t('connect.usage.reset') }}
        </BaseButton>
      </div>
    </section>

    <div v-if="loading && summary === null" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="index in 4" :key="index" class="panel p-4">
        <BaseSkeleton :rows="2" />
      </div>
    </div>

    <template v-else-if="summary">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          :label="t('connect.usage.events')"
          :value="formatNumber(summary.events)"
          :hint="t('connect.usage.window', { from: summary.period.from, to: summary.period.to })"
        />
        <StatCard
          :label="t('connect.usage.requests')"
          :value="formatNumber(summary.requests)"
          :hint="t('connect.usage.failuresHint', { count: summary.failures })"
        />
        <StatCard
          :label="t('connect.usage.tokens')"
          :value="formatNumber(summary.tokens)"
        />
        <StatCard
          :label="t('connect.usage.estimatedCost')"
          :value="usd(summary.estimated_cost_usd)"
          :hint="t('connect.usage.pricingHint', {
            priced: summary.priced_events,
            unknown: summary.unpriced_events,
            other: summary.non_usd_events,
          })"
        />
      </div>

      <div v-if="summary.events === 0">
        <div class="panel">
          <BaseEmptyState
            :title="t('connect.usage.emptyTitle')"
            :description="t('connect.usage.emptyBody')"
          />
        </div>
      </div>

      <template v-else>
        <div class="grid gap-4 lg:grid-cols-2">
          <section class="panel overflow-hidden">
            <div class="border-b border-line px-4 py-3">
              <h2 class="text-h4 font-semibold text-ink">{{ t('connect.usage.byProvider') }}</h2>
              <p class="mt-0.5 text-small text-muted">{{ t('connect.usage.breakdownBody') }}</p>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-small">
                <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
                  <tr>
                    <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.provider') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.events') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.failures') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.estimatedCost') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in summary.by_provider" :key="`provider-${index}`" class="border-b border-line last:border-0">
                    <td class="px-4 py-2 text-ink">{{ breakdownLabel(row) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.events) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.failures) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ usd(row.estimated_cost_usd) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="panel overflow-hidden">
            <div class="border-b border-line px-4 py-3">
              <h2 class="text-h4 font-semibold text-ink">{{ t('connect.usage.byOperation') }}</h2>
              <p class="mt-0.5 text-small text-muted">{{ t('connect.usage.breakdownBody') }}</p>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-small">
                <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
                  <tr>
                    <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.operation') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.events') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.quantity') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.estimatedCost') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in summary.by_operation" :key="`operation-${index}`" class="border-b border-line last:border-0">
                    <td class="px-4 py-2 text-ink">{{ breakdownLabel(row) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.events) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.quantity, 2) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ usd(row.estimated_cost_usd) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="panel overflow-hidden">
            <div class="border-b border-line px-4 py-3">
              <h2 class="text-h4 font-semibold text-ink">{{ t('connect.usage.byUnit') }}</h2>
              <p class="mt-0.5 text-small text-muted">{{ t('connect.usage.unitBody') }}</p>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-small">
                <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
                  <tr>
                    <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.unit') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.events') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.quantity') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in summary.by_unit" :key="`unit-${index}`" class="border-b border-line last:border-0">
                    <td class="px-4 py-2 text-ink">{{ breakdownLabel(row) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.events) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.quantity, 2) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="panel overflow-hidden">
            <div class="border-b border-line px-4 py-3">
              <h2 class="text-h4 font-semibold text-ink">{{ t('connect.usage.byStore') }}</h2>
              <p class="mt-0.5 text-small text-muted">{{ t('connect.usage.breakdownBody') }}</p>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-small">
                <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
                  <tr>
                    <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.store') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.events') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.failures') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.estimatedCost') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in summary.by_store" :key="`store-${index}`" class="border-b border-line last:border-0">
                    <td class="px-4 py-2 text-ink">{{ breakdownLabel(row) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.events) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.failures) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ usd(row.estimated_cost_usd) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section v-if="isPlatform" class="panel overflow-hidden lg:col-span-2">
            <div class="border-b border-line px-4 py-3">
              <h2 class="text-h4 font-semibold text-ink">{{ t('connect.usage.byTenant') }}</h2>
              <p class="mt-0.5 text-small text-muted">{{ t('connect.usage.breakdownBody') }}</p>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-small">
                <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
                  <tr>
                    <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.tenant') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.events') }}</th>
                    <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.estimatedCost') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in summary.by_tenant" :key="`tenant-${index}`" class="border-b border-line last:border-0">
                    <td class="px-4 py-2 text-ink">{{ breakdownLabel(row) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ formatNumber(row.events) }}</td>
                    <td class="px-4 py-2 text-end text-muted">{{ usd(row.estimated_cost_usd) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section class="panel overflow-hidden">
          <div class="border-b border-line px-4 py-3">
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.usage.daily') }}</h2>
            <p class="mt-0.5 text-small text-muted">{{ t('connect.usage.dailyBody') }}</p>
          </div>
          <div class="space-y-3 p-4">
            <div v-for="day in summary.daily" :key="day.date" class="grid grid-cols-[7rem_1fr_5rem] items-center gap-3 text-small">
              <span class="text-muted">{{ day.date }}</span>
              <div class="h-2 overflow-hidden rounded-full bg-surface-2">
                <div class="h-full rounded-full bg-brand-700" :style="{ width: dailyWidth(day.events) }" />
              </div>
              <span class="text-end text-ink">{{ formatNumber(day.events) }}</span>
            </div>
          </div>
        </section>

        <section class="panel overflow-hidden">
          <div class="border-b border-line px-4 py-3">
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.usage.recentEvents') }}</h2>
            <p class="mt-0.5 text-small text-muted">{{ t('connect.usage.redactionBody') }}</p>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-small">
              <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
                <tr>
                  <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.time') }}</th>
                  <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.provider') }}</th>
                  <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.operation') }}</th>
                  <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.status.label') }}</th>
                  <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.quantity') }}</th>
                  <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.tokens') }}</th>
                  <th scope="col" class="px-4 py-2 text-end">{{ t('connect.usage.estimatedCost') }}</th>
                  <th scope="col" class="px-4 py-2 text-start">{{ t('connect.usage.costKind') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="event in summary.recent_events" :key="event.id" class="border-b border-line last:border-0">
                  <td class="px-4 py-2 text-muted">{{ formatDateTime(event.occurred_at) }}</td>
                  <td class="px-4 py-2 text-ink">{{ event.provider ?? '—' }}</td>
                  <td class="px-4 py-2 text-ink">{{ event.operation }}</td>
                  <td class="px-4 py-2">
                    <BaseBadge :tone="statusTone(event.status)" size="sm">
                      {{ statusLabel(event.status) }}
                    </BaseBadge>
                  </td>
                  <td class="px-4 py-2 text-end text-muted">{{ formatNumber(event.quantity, 2) }} {{ event.unit }}</td>
                  <td class="px-4 py-2 text-end text-muted">{{ formatNumber(event.total_tokens) }}</td>
                  <td class="px-4 py-2 text-end text-muted">
                    {{ event.estimated_cost === null ? '—' : usd(event.estimated_cost) }}
                  </td>
                  <td class="px-4 py-2 text-muted">{{ costKindLabel(event.cost_kind) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </template>

    <div v-else-if="!loading" class="panel">
      <BaseEmptyState
        :title="t('connect.usage.emptyTitle')"
        :description="t('connect.usage.emptyBody')"
      />
    </div>
  </div>
</template>
