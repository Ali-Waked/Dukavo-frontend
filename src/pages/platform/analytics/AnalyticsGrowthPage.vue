<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import TrendChart, { type TrendSeries } from '@/components/charts/TrendChart.vue'
import { tDynamic, useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatChange, formatCurrency, formatNumber } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('growth', params),
)

const cardEntries = computed(() => Object.entries(data.value?.cards ?? {}))

function cardValue(value: number | Record<string, number>): string {
  if (typeof value === 'number') return formatNumber(value)
  return Object.entries(value)
    .map(([currency, amount]) => `${currency} ${formatCurrency(amount, currency, { showSymbol: false })}`)
    .join(' · ')
}

const series = computed<TrendSeries[]>(() => {
  const palette: Record<string, string> = {
    tenants: '#0f766e',
    users: '#2563eb',
    stores: '#16a34a',
    orders: '#d97706',
    payments_succeeded: '#14b8a6',
  }
  return Object.keys(palette).map((key) => ({
    key,
    label: tDynamic('platform.analytics.growthSeries', key),
    color: palette[key]!,
    values: (data.value?.series ?? []).map((point) => point[key as keyof typeof point] as number),
  }))
})

const statuses = computed(() => Object.entries(data.value?.subscription_statuses ?? {}))

function exportCsv(): void {
  const report = data.value
  if (!report) return
  downloadAnalyticsCsv(
    'analytics-growth.csv',
    analyticsCsv(
      [t('platform.analytics.shared.date'), ...series.value.map((entry) => entry.label)],
      report.series.map((point) => [
        point.date,
        point.tenants,
        point.users,
        point.stores,
        point.orders,
        point.payments_succeeded,
      ]),
    ),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsGrowth')"
    :description="t('platform.analytics.growth.description')"
    :loading="loading"
    :error="error"
    :range="range"
    :from="from"
    :to="to"
    @update:range="applyRange($event, { from, to })"
    @update:from="from = $event; reload()"
    @update:to="to = $event; reload()"
    @refresh="reload"
    @export="exportCsv"
  >
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="[key, card] in cardEntries" :key="key" class="surface p-5">
        <p class="text-sm font-medium text-muted">{{ tDynamic('platform.analytics.growthCards', key) }}</p>
        <p class="mt-2 text-h1 font-semibold tracking-tight tabular-nums text-ink">{{ cardValue(card.value) }}</p>
        <p class="mt-2 text-caption text-subtle">
          <template v-if="typeof card.value === 'number' && formatChange(card.value, typeof card.previous === 'number' ? card.previous : null)">
            {{ formatChange(card.value, typeof card.previous === 'number' ? card.previous : null) }} · {{ t('platform.analytics.growth.previous') }}
          </template>
          <template v-else>{{ t('platform.analytics.growth.fromBusinessTables') }}</template>
        </p>
      </div>
    </div>

    <AnalyticsPanel :title="t('platform.analytics.growth.trend')" :subtitle="`${data?.window.from ?? ''} — ${data?.window.until ?? ''}`">
      <TrendChart
        :labels="(data?.series ?? []).map((point) => point.date)"
        :series="series"
        :loading="loading && !data"
        :aria-label="t('platform.analytics.growth.trend')"
        :empty-title="t('platform.analytics.shared.noData')"
        toggleable
      />
    </AnalyticsPanel>

    <div class="grid gap-4 lg:grid-cols-2">
      <AnalyticsPanel :title="t('platform.analytics.growth.subscriptions')">
        <ul v-if="statuses.length" class="space-y-2 text-sm">
          <li v-for="[status, count] in statuses" :key="status" class="flex justify-between gap-3">
            <span class="text-muted">{{ tDynamic('platform.analytics.subscription', status) }}</span>
            <span class="font-semibold tabular-nums text-ink">{{ formatNumber(count) }}</span>
          </li>
        </ul>
        <p v-else class="py-6 text-center text-sm text-muted">{{ t('platform.analytics.shared.noData') }}</p>
      </AnalyticsPanel>
      <AnalyticsPanel :title="t('platform.analytics.shared.definitions')">
        <div class="space-y-2">
          <AnalyticsDefinitionNote v-for="(note, key) in data?.payment_definitions ?? {}" :key="key" :text="note" />
          <AnalyticsDefinitionNote v-if="!data" :text="t('platform.analytics.growth.gmvHint')" />
        </div>
      </AnalyticsPanel>
    </div>
  </AnalyticsReportPage>
</template>
