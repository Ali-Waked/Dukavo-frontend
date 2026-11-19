<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import BarMeters, { type MeterItem } from '@/components/charts/BarMeters.vue'
import MiniList, { type MiniListItem } from '@/components/charts/MiniList.vue'
import TrendChart, { type TrendSeries } from '@/components/charts/TrendChart.vue'
import StatCard from '@/components/ui/StatCard.vue'
import { Activity, Clock3, Eye, RefreshCw } from '@/components/icons'
import { useI18n, tDynamic } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatNumber, formatPercent } from '@/utils/format'
import type { AnalyticsNamedRow } from '@/types/platformAnalytics'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('website', params),
)

function meters(rows: AnalyticsNamedRow[], label: (row: AnalyticsNamedRow) => string): MeterItem[] {
  const max = Math.max(1, ...rows.map((row) => row.count))
  return rows.map((row) => ({
    id: row.path ?? row.device ?? row.country ?? row.browser ?? row.feature ?? 'unknown',
    label: label(row),
    value: formatNumber(row.count),
    ratio: row.count / max,
    selectable: false,
  }))
}

const topPages = computed(() => meters(data.value?.top_pages ?? [], (row) => row.path ?? '—'))
const devices = computed(() => meters(data.value?.devices ?? [], (row) => tDynamic('platform.analytics.device', row.device ?? 'unknown')))
const countries = computed(() => meters(data.value?.countries ?? [], (row) => row.country ?? '—'))
const browsers = computed(() => meters(data.value?.browsers ?? [], (row) => row.browser ?? '—'))

const series = computed<TrendSeries[]>(() => [
  {
    key: 'page_views',
    label: t('platform.analytics.shared.pageViews'),
    color: 'var(--color-brand-700)',
    values: (data.value?.series ?? []).map((point) => point.page_views),
  },
])

const providerItems = computed<MiniListItem[]>(() =>
  (data.value?.external_providers ?? []).map((provider) => {
    const name = String(provider.name ?? 'unknown')
    return {
      id: name,
      title: tDynamic('platform.analytics.provider', name),
      meta: provider.metrics_note ? String(provider.metrics_note) : undefined,
      trailing: provider.enabled ? t('platform.analytics.shared.enabled') : t('platform.analytics.shared.disabled'),
      trailingTone: provider.enabled ? 'success' : 'neutral',
    }
  }),
)

function exportCsv(): void {
  const report = data.value
  if (!report) return
  downloadAnalyticsCsv(
    'analytics-website.csv',
    analyticsCsv(
      [t('platform.analytics.shared.date'), t('platform.analytics.shared.pageViews')],
      report.series.map((point) => [point.date, point.page_views]),
    ),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsWebsite')"
    :description="t('platform.analytics.website.description')"
    :loading="loading"
    :error="error"
    :state="data?.state"
    :range="range"
    :from="from"
    :to="to"
    @update:range="applyRange($event, { from, to })"
    @update:from="from = $event; reload()"
    @update:to="to = $event; reload()"
    @refresh="reload"
    @export="exportCsv"
  >
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard :label="t('platform.analytics.shared.pageViews')" :value="formatNumber(data?.totals.page_views)" :icon="Eye" :loading="loading && !data" />
      <StatCard :label="t('platform.analytics.shared.uniqueVisitors')" :value="formatNumber(data?.totals.unique_visitors)" :icon="Activity" :hint="t('platform.analytics.overview.uniqueHint')" :loading="loading && !data" />
      <StatCard :label="t('platform.analytics.shared.sessions')" :value="formatNumber(data?.totals.sessions)" :loading="loading && !data" />
      <StatCard :label="t('platform.analytics.website.bounceRate')" :value="formatPercent(data?.totals.bounce_rate)" :icon="RefreshCw" :loading="loading && !data" />
      <StatCard :label="t('platform.analytics.website.averageEngagement')" :value="formatNumber(data?.totals.average_engagement_seconds) + 's'" :icon="Clock3" :loading="loading && !data" />
    </div>

    <AnalyticsPanel :title="t('platform.analytics.website.trend')" :subtitle="`${data?.window.from ?? ''} — ${data?.window.until ?? ''}`">
      <TrendChart
        :labels="(data?.series ?? []).map((point) => point.date)"
        :series="series"
        :loading="loading && !data"
        :aria-label="t('platform.analytics.website.trend')"
        :empty-title="t('platform.analytics.shared.noData')"
      />
    </AnalyticsPanel>

    <div class="grid gap-4 lg:grid-cols-2">
      <AnalyticsPanel :title="t('platform.analytics.website.topPages')">
        <BarMeters :items="topPages" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      </AnalyticsPanel>
      <AnalyticsPanel :title="t('platform.analytics.website.devices')">
        <BarMeters :items="devices" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      </AnalyticsPanel>
      <AnalyticsPanel :title="t('platform.analytics.website.countries')">
        <BarMeters :items="countries" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      </AnalyticsPanel>
      <AnalyticsPanel :title="t('platform.analytics.website.browsers')">
        <BarMeters :items="browsers" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      </AnalyticsPanel>
    </div>

    <AnalyticsPanel :title="t('platform.analytics.website.externalProviders')" :subtitle="t('platform.analytics.website.externalHint')">
      <MiniList :items="providerItems" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      <div class="mt-3">
        <AnalyticsDefinitionNote :text="t('platform.analytics.website.externalNote')" />
      </div>
    </AnalyticsPanel>
  </AnalyticsReportPage>
</template>
