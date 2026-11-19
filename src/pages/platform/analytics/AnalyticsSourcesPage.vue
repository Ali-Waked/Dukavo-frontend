<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import BarMeters, { type MeterItem } from '@/components/charts/BarMeters.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import { tDynamic, useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatNumber } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('sources', params),
)

const columns = computed<TableColumn[]>(() => [
  { key: 'source', label: t('platform.analytics.sources.source') },
  { key: 'sessions', label: t('platform.analytics.shared.sessions'), align: 'end' },
  { key: 'visitors', label: t('platform.analytics.shared.visitors'), align: 'end' },
  { key: 'mediums', label: t('platform.analytics.shared.mediums') },
])

const bars = computed<MeterItem[]>(() => {
  const rows = data.value?.sources ?? []
  const max = Math.max(1, ...rows.map((row) => row.sessions))
  return rows.map((row) => ({
    id: row.source,
    label: row.source,
    meta: t('platform.analytics.shared.sessions'),
    value: formatNumber(row.sessions),
    ratio: row.sessions / max,
  }))
})

function mediumLabel(key: string): string {
  return tDynamic('platform.analytics.medium', key)
}

function exportCsv(): void {
  const report = data.value
  if (!report) return
  downloadAnalyticsCsv(
    'analytics-sources.csv',
    analyticsCsv(
      [t('platform.analytics.sources.source'), t('platform.analytics.shared.sessions'), t('platform.analytics.shared.visitors'), t('platform.analytics.shared.mediums')],
      report.sources.map((row) => [
        row.source,
        row.sessions,
        row.visitors,
        Object.entries(row.mediums).map(([medium, count]) => `${medium}: ${count}`).join('; '),
      ]),
    ),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsSources')"
    :description="t('platform.analytics.sources.description')"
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
    <AnalyticsPanel :title="t('platform.analytics.sources.table')">
      <BaseTable :columns="columns" :rows="data?.sources ?? []" :loading="loading && !data">
        <tr v-for="row in data?.sources ?? []" :key="row.source">
          <td class="px-4 py-3 font-medium text-ink">{{ row.source }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(row.sessions) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(row.visitors) }}</td>
          <td class="px-4 py-3">
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="(count, medium) in row.mediums"
                :key="String(medium)"
                class="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
              >
                {{ mediumLabel(String(medium)) }} · {{ formatNumber(count) }}
              </span>
            </div>
          </td>
        </tr>
        <template #empty>
          <div class="px-4 py-10 text-center text-sm text-muted">{{ t('platform.analytics.shared.noData') }}</div>
        </template>
      </BaseTable>
      <div class="mt-4">
        <AnalyticsDefinitionNote :text="data?.definition ?? t('platform.analytics.sources.description')" />
      </div>
    </AnalyticsPanel>

    <AnalyticsPanel :title="t('platform.analytics.sources.chart')">
      <BarMeters :items="bars" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
    </AnalyticsPanel>
  </AnalyticsReportPage>
</template>
