<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import { tDynamic, useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatNumber } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('ai', params),
)

const columns = computed<TableColumn[]>(() => [
  { key: 'feature', label: t('platform.analytics.ai.feature') },
  { key: 'provider', label: t('platform.analytics.ai.provider') },
  { key: 'status', label: t('platform.analytics.ai.status') },
  { key: 'requests', label: t('platform.analytics.ai.requests'), align: 'end' },
  { key: 'tokens', label: t('platform.analytics.ai.tokens'), align: 'end' },
])

function exportCsv(): void {
  const report = data.value
  if (!report) return
  downloadAnalyticsCsv(
    'analytics-ai.csv',
    analyticsCsv(
      [
        t('platform.analytics.ai.feature'),
        t('platform.analytics.ai.provider'),
        t('platform.analytics.ai.status'),
        t('platform.analytics.ai.requests'),
        t('platform.analytics.ai.tokens'),
      ],
      report.usage.map((row) => [row.feature, row.provider, row.status, row.requests, row.tokens]),
    ),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsAi')"
    :description="t('platform.analytics.ai.description')"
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
    <AnalyticsPanel :title="t('platform.analytics.ai.usage')">
      <BaseTable :columns="columns" :rows="data?.usage ?? []" :loading="loading && !data">
        <tr v-for="row in data?.usage ?? []" :key="`${row.feature}-${row.provider}-${row.status}`">
          <td class="px-4 py-3 font-medium text-ink">{{ tDynamic('platform.analytics.aiFeatures', row.feature) }}</td>
          <td class="px-4 py-3 text-muted">{{ tDynamic('platform.analytics.provider', row.provider) }}</td>
          <td class="px-4 py-3 text-muted">{{ tDynamic('platform.analytics.aiStatus', row.status) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(row.requests) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(row.tokens) }}</td>
        </tr>
        <template #empty>
          <div class="px-4 py-10 text-center text-sm text-muted">{{ t('platform.analytics.shared.noData') }}</div>
        </template>
      </BaseTable>
      <div class="mt-4">
        <AnalyticsDefinitionNote :text="data?.definition ?? t('platform.analytics.ai.description')" />
      </div>
    </AnalyticsPanel>
  </AnalyticsReportPage>
</template>
