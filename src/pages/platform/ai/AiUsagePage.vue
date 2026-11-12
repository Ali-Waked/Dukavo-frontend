<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Activity,
  AlertTriangle,
  CircleDollarSign,
  Layers,
  RefreshCw,
  ShieldCheck,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import StatCard from '@/components/ui/StatCard.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchAiAdminUsage } from '@/services/aiAdminService'
import type { AiAdminUsage } from '@/types/aiAdmin'
import { formatCurrency, formatDateTime, formatNumber } from '@/utils/format'

/**
 * Platform AI usage.
 *
 * Consumption across every workspace: which providers and tasks carry
 * traffic, what it cost, and which failure categories dominate. Costs are
 * estimates from declared per-model prices — they are operational signal,
 * never a billing figure.
 */

const { t } = useI18n()
const toast = useToast()

const days = ref('30')
const loading = ref(true)
const loadError = ref<string | null>(null)
const usage = ref<AiAdminUsage | null>(null)

const dayOptions = computed(() => [
  { value: '7', label: t('common.last7Days') },
  { value: '30', label: t('common.last30Days') },
  { value: '90', label: t('aiAdmin.range90Days') },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    usage.value = await fetchAiAdminUsage(Number(days.value))
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function selectDays(value: string): void {
  days.value = value
  void load()
}

onMounted(load)
</script>

<template>
  <div>
    <PageHeader :title="t('aiAdmin.usage.title')" :description="t('aiAdmin.usage.subtitle')">
      <template #actions>
        <BaseSelect
          :model-value="days"
          :options="dayOptions"
          :aria-label="t('aiAdmin.rangeLabel')"
          class="w-40"
          @update:model-value="selectDays"
        />
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" class="mb-4">
      {{ t('aiAdmin.usage.estimatesNote') }}
    </BaseAlert>

    <div v-if="loading" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <BaseSkeleton v-for="index in 8" :key="index" block height="h-24" />
    </div>

    <template v-else-if="usage">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard :label="t('aiAdmin.stat.requests')" :value="formatNumber(usage.totals.requests)" :icon="Activity" />
        <StatCard :label="t('aiAdmin.stat.failures')" :value="formatNumber(usage.totals.failures)" :icon="ShieldCheck" />
        <StatCard :label="t('aiAdmin.stat.tokens')" :value="formatNumber(usage.totals.tokens)" :icon="Layers" />
        <StatCard
          :label="t('aiAdmin.stat.estimatedCost')"
          :value="formatCurrency(usage.totals.estimated_cost_usd, 'USD')"
          :icon="CircleDollarSign"
        />
        <StatCard :label="t('aiAdmin.stat.fallbacks')" :value="formatNumber(usage.totals.fallback_requests)" :icon="Layers" />
        <StatCard :label="t('aiAdmin.stat.cacheHits')" :value="formatNumber(usage.totals.cache_hits)" :icon="RefreshCw" />
        <StatCard :label="t('aiAdmin.stat.uniqueTenants')" :value="formatNumber(usage.totals.unique_tenants)" :icon="Activity" />
      </div>

      <!-- By provider -->
      <section class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.usage.byProviderHeading') }}</h2>

        <BaseEmptyState
          v-if="usage.by_provider.length === 0"
          :icon="Activity"
          :title="t('aiAdmin.usage.emptyTitle')"
          :description="t('aiAdmin.usage.emptyBody')"
          class="surface mt-4"
          compact
        />

        <ul v-else class="mt-4 divide-y divide-line rounded-lg border border-line">
          <li v-for="row in usage.by_provider" :key="row.provider" class="flex flex-wrap items-center gap-4 p-4">
            <p class="min-w-40 flex-1 text-sm font-semibold text-ink">
              <span class="font-mono" dir="ltr">{{ row.provider }}</span>
            </p>
            <p class="text-caption text-muted">
              {{ t('aiAdmin.usage.requestsLabel', { count: formatNumber(row.requests) }) }}
              · {{ t('aiAdmin.usage.failuresLabel', { count: formatNumber(row.failures) }) }}
              · {{ t('aiAdmin.usage.tokensLabel', { count: formatNumber(row.tokens) }) }}
              · {{ t('aiAdmin.usage.costLabel', { cost: formatCurrency(row.estimated_cost_usd, 'USD') }) }}
            </p>
          </li>
        </ul>
      </section>

      <!-- By task -->
      <section class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.usage.byTaskHeading') }}</h2>

        <BaseEmptyState
          v-if="usage.by_task.length === 0"
          :icon="Activity"
          :title="t('aiAdmin.usage.emptyTitle')"
          :description="t('aiAdmin.usage.emptyBody')"
          class="surface mt-4"
          compact
        />

        <ul v-else class="mt-4 divide-y divide-line rounded-lg border border-line">
          <li v-for="row in usage.by_task" :key="row.task" class="flex flex-wrap items-center gap-4 p-4">
            <p class="min-w-40 flex-1 text-sm font-semibold text-ink">
              <span class="font-mono" dir="ltr">{{ row.task }}</span>
            </p>
            <p class="text-caption text-muted">
              {{ t('aiAdmin.usage.requestsLabel', { count: formatNumber(row.requests) }) }}
              · {{ t('aiAdmin.usage.failuresLabel', { count: formatNumber(row.failures) }) }}
              · {{ t('aiAdmin.usage.tokensLabel', { count: formatNumber(row.tokens) }) }}
              · {{ t('aiAdmin.usage.costLabel', { cost: formatCurrency(row.estimated_cost_usd, 'USD') }) }}
            </p>
          </li>
        </ul>
      </section>

      <!-- By tenant -->
      <section class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.usage.byTenantHeading') }}</h2>

        <BaseEmptyState
          v-if="usage.by_tenant.length === 0"
          :icon="Layers"
          :title="t('aiAdmin.usage.emptyTitle')"
          :description="t('aiAdmin.usage.emptyBody')"
          class="surface mt-4"
          compact
        />

        <ul v-else class="mt-4 divide-y divide-line rounded-lg border border-line">
          <li v-for="row in usage.by_tenant" :key="row.tenant_id" class="flex flex-wrap items-center gap-4 p-4">
            <p class="min-w-40 flex-1 text-sm font-semibold text-ink">{{ row.tenant_name }}</p>
            <p class="text-caption text-muted">
              {{ t('aiAdmin.usage.requestsLabel', { count: formatNumber(row.requests) }) }}
              · {{ t('aiAdmin.usage.tokensLabel', { count: formatNumber(row.tokens) }) }}
              · {{ t('aiAdmin.usage.costLabel', { cost: formatCurrency(row.estimated_cost_usd, 'USD') }) }}
            </p>
          </li>
        </ul>
      </section>

      <!-- Failure categories -->
      <section class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.usage.failureCategoriesHeading') }}</h2>

        <BaseEmptyState
          v-if="usage.failure_categories.length === 0"
          :icon="ShieldCheck"
          :title="t('aiAdmin.usage.noFailuresTitle')"
          :description="t('aiAdmin.usage.noFailuresBody')"
          class="surface mt-4"
          compact
        />

        <ul v-else class="mt-4 divide-y divide-line rounded-lg border border-line">
          <li v-for="row in usage.failure_categories" :key="row.error_category" class="flex flex-wrap items-center gap-4 p-4">
            <p class="min-w-40 flex-1 text-sm font-semibold text-ink">
              <AlertTriangle class="me-1.5 inline size-4 text-warning" aria-hidden="true" />
              {{ t(`aiAdmin.errorCategory.${row.error_category}`) }}
            </p>
            <p class="text-caption text-muted">
              {{ t('aiAdmin.usage.countLabel', { count: formatNumber(row.count) }) }}
            </p>
          </li>
        </ul>
      </section>

      <!-- Daily -->
      <section class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.usage.dailyHeading') }}</h2>

        <BaseEmptyState
          v-if="usage.daily.length === 0"
          :icon="Activity"
          :title="t('aiAdmin.usage.emptyTitle')"
          :description="t('aiAdmin.usage.emptyBody')"
          class="surface mt-4"
          compact
        />

        <ul v-else class="mt-4 divide-y divide-line rounded-lg border border-line">
          <li v-for="row in usage.daily" :key="row.date" class="flex flex-wrap items-center gap-4 p-4">
            <p class="min-w-40 flex-1 text-sm font-semibold text-ink">{{ formatDateTime(row.date) }}</p>
            <p class="text-caption text-muted">
              {{ t('aiAdmin.usage.requestsLabel', { count: formatNumber(row.requests) }) }}
              · {{ t('aiAdmin.usage.failuresLabel', { count: formatNumber(row.failures) }) }}
              · {{ t('aiAdmin.usage.costLabel', { cost: formatCurrency(row.estimated_cost_usd, 'USD') }) }}
            </p>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
