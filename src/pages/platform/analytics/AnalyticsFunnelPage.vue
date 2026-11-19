<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import StatCard from '@/components/ui/StatCard.vue'
import { TrendingUp } from '@/components/icons'
import { tDynamic, useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatNumber, formatPercent } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('funnel', params),
)

const columns = computed<TableColumn[]>(() => [
  { key: 'step', label: t('platform.analytics.funnel.step') },
  { key: 'visitors', label: t('platform.analytics.shared.visitors'), align: 'end' },
  { key: 'events', label: t('platform.analytics.shared.events'), align: 'end' },
  { key: 'conversion_from_entry', label: t('platform.analytics.funnel.conversionFromEntry'), align: 'end' },
  { key: 'drop_off', label: t('platform.analytics.funnel.dropOff'), align: 'end' },
  { key: 'average_time', label: t('platform.analytics.funnel.averageTime'), align: 'end' },
])

function stepLabel(key: string, fallback: string): string {
  const translated = tDynamic('platform.analytics.funnelStep', key)
  return translated === key ? fallback : translated
}

function minutes(value: number | null): string {
  return value === null ? '—' : `${formatNumber(value, 1)}m`
}

function exportCsv(): void {
  const report = data.value
  if (!report) return
  downloadAnalyticsCsv(
    'analytics-funnel.csv',
    analyticsCsv(
      [
        t('platform.analytics.funnel.step'),
        t('platform.analytics.shared.visitors'),
        t('platform.analytics.shared.events'),
        t('platform.analytics.funnel.conversionFromEntry'),
        t('platform.analytics.funnel.dropOff'),
        t('platform.analytics.funnel.averageTime'),
      ],
      report.steps.map((step) => [
        stepLabel(step.key, step.label),
        step.visitors,
        step.events,
        step.conversion_from_entry,
        step.drop_off_from_previous,
        step.average_time_from_previous_minutes ?? '',
      ]),
    ),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsFunnel')"
    :description="t('platform.analytics.funnel.description')"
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
      :label="t('platform.analytics.funnel.completionRate')"
      :value="formatPercent(data?.completion_rate)"
      :icon="TrendingUp"
      :hint="t('platform.analytics.funnel.hint')"
      :loading="loading && !data"
    />

    <AnalyticsPanel :title="t('platform.analytics.funnel.steps')">
      <BaseTable :columns="columns" :rows="data?.steps ?? []" :loading="loading && !data">
        <tr v-for="step in data?.steps ?? []" :key="step.key">
          <td class="px-4 py-3 font-medium text-ink">{{ stepLabel(step.key, step.label) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(step.visitors) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(step.events) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatPercent(step.conversion_from_entry) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatPercent(step.drop_off_from_previous) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ minutes(step.average_time_from_previous_minutes) }}</td>
        </tr>
        <template #empty>
          <div class="px-4 py-10 text-center text-sm text-muted">{{ t('platform.analytics.shared.noData') }}</div>
        </template>
      </BaseTable>
      <div class="mt-4">
        <AnalyticsDefinitionNote :text="data?.definitions ?? t('platform.analytics.funnel.description')" />
      </div>
    </AnalyticsPanel>
  </AnalyticsReportPage>
</template>
