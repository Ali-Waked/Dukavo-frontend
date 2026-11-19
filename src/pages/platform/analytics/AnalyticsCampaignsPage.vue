<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import { useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatNumber, formatPercent } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('campaigns', params),
)

const columns = computed<TableColumn[]>(() => [
  { key: 'campaign', label: t('platform.analytics.campaigns.campaign') },
  { key: 'sessions', label: t('platform.analytics.shared.sessions'), align: 'end' },
  { key: 'visitors', label: t('platform.analytics.shared.visitors'), align: 'end' },
  { key: 'registrations', label: t('platform.analytics.campaigns.registrations'), align: 'end' },
  { key: 'conversion_rate', label: t('platform.analytics.campaigns.conversionRate'), align: 'end' },
])

function exportCsv(): void {
  const report = data.value
  if (!report) return
  downloadAnalyticsCsv(
    'analytics-campaigns.csv',
    analyticsCsv(
      [
        t('platform.analytics.campaigns.campaign'),
        t('platform.analytics.shared.sessions'),
        t('platform.analytics.shared.visitors'),
        t('platform.analytics.campaigns.registrations'),
        t('platform.analytics.campaigns.conversionRate'),
      ],
      report.campaigns.map((row) => [row.campaign, row.sessions, row.visitors, row.registrations, row.conversion_rate]),
    ),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsCampaigns')"
    :description="t('platform.analytics.campaigns.description')"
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
    <AnalyticsPanel :title="t('platform.analytics.campaigns.table')">
      <BaseTable :columns="columns" :rows="data?.campaigns ?? []" :loading="loading && !data">
        <tr v-for="row in data?.campaigns ?? []" :key="row.campaign">
          <td class="px-4 py-3 font-medium text-ink">{{ row.campaign }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(row.sessions) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(row.visitors) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatNumber(row.registrations) }}</td>
          <td class="px-4 py-3 text-end tabular-nums text-ink">{{ formatPercent(row.conversion_rate) }}</td>
        </tr>
        <template #empty>
          <div class="px-4 py-10 text-center text-sm text-muted">{{ t('platform.analytics.shared.noData') }}</div>
        </template>
      </BaseTable>
      <div class="mt-4">
        <AnalyticsDefinitionNote :text="data?.definition ?? t('platform.analytics.campaigns.description')" />
      </div>
    </AnalyticsPanel>
  </AnalyticsReportPage>
</template>
