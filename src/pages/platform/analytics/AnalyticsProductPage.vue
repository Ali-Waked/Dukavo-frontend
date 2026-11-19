<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import BarMeters, { type MeterItem } from '@/components/charts/BarMeters.vue'
import StatCard from '@/components/ui/StatCard.vue'
import { Users } from '@/components/icons'
import { tDynamic, useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatNumber } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('product', params),
)

const features = computed<MeterItem[]>(() => {
  const rows = data.value?.features ?? []
  const max = Math.max(1, ...rows.map((row) => row.events))
  return rows.map((row) => ({
    id: row.feature,
    label: tDynamic('platform.analytics.productFeature', row.feature),
    value: formatNumber(row.events),
    ratio: row.events / max,
  }))
})

function exportCsv(): void {
  const report = data.value
  if (!report) return
  downloadAnalyticsCsv(
    'analytics-product.csv',
    analyticsCsv(
      [t('platform.analytics.product.feature'), t('platform.analytics.shared.events')],
      report.features.map((row) => [row.feature, row.events]),
    ),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsProduct')"
    :description="t('platform.analytics.product.description')"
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
    <StatCard
      :label="t('platform.analytics.product.activeTenants')"
      :value="formatNumber(data?.active_tenants)"
      :icon="Users"
      :hint="t('platform.analytics.product.activeHint')"
      :loading="loading && !data"
    />

    <AnalyticsPanel :title="t('platform.analytics.product.features')">
      <BarMeters :items="features" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      <div class="mt-4">
        <AnalyticsDefinitionNote :text="data?.definition ?? t('platform.analytics.product.description')" />
      </div>
    </AnalyticsPanel>
  </AnalyticsReportPage>
</template>
