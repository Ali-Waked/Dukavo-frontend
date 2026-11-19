<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import BarMeters, { type MeterItem } from '@/components/charts/BarMeters.vue'
import StatCard from '@/components/ui/StatCard.vue'
import { Download, Smartphone } from '@/components/icons'
import { tDynamic, useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { analyticsCsv, downloadAnalyticsCsv } from '@/utils/analyticsCsv'
import { formatNumber } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('mobile', params),
)

function toMeters(values: Record<string, number>, prefix: string): MeterItem[] {
  const entries = Object.entries(values)
  const max = Math.max(1, ...entries.map(([, value]) => value))
  return entries.map(([key, value]) => ({
    id: key,
    label: tDynamic(prefix, key),
    value: formatNumber(value),
    ratio: value / max,
  }))
}

const stageMeters = computed(() => toMeters(data.value?.totals.stages ?? {}, 'platform.analytics.downloadStage'))
const eventMeters = computed(() => toMeters(data.value?.totals.app_events ?? {}, 'platform.analytics.mobileEvent'))
const platformMeters = computed(() => toMeters(data.value?.installations_by_platform ?? {}, 'platform.analytics.platform'))

function exportCsv(): void {
  const report = data.value
  if (!report) return
  const rows = [
    [t('platform.analytics.mobile.installations'), report.totals.installations],
    ...Object.entries(report.totals.stages).map(([key, value]) => [tDynamic('platform.analytics.downloadStage', key), value]),
    ...Object.entries(report.totals.app_events).map(([key, value]) => [tDynamic('platform.analytics.mobileEvent', key), value]),
    ...Object.entries(report.installations_by_platform).map(([key, value]) => [tDynamic('platform.analytics.platform', key), value]),
  ]
  downloadAnalyticsCsv(
    'analytics-mobile.csv',
    analyticsCsv([t('platform.analytics.shared.metric'), t('platform.analytics.shared.value')], rows),
  )
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsMobile')"
    :description="t('platform.analytics.mobile.description')"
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
    <div class="grid gap-4 sm:grid-cols-2">
      <StatCard :label="t('platform.analytics.mobile.installations')" :value="formatNumber(data?.totals.installations)" :icon="Smartphone" :hint="t('platform.analytics.mobile.installHint')" :loading="loading && !data" />
      <StatCard :label="t('platform.analytics.mobile.downloadClicks')" :value="formatNumber(data?.totals.stages?.click)" :icon="Download" :hint="t('platform.analytics.mobile.clickHint')" :loading="loading && !data" />
    </div>

    <div class="grid gap-4 lg:grid-cols-3">
      <AnalyticsPanel :title="t('platform.analytics.mobile.stages')">
        <BarMeters :items="stageMeters" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      </AnalyticsPanel>
      <AnalyticsPanel :title="t('platform.analytics.mobile.appEvents')">
        <BarMeters :items="eventMeters" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      </AnalyticsPanel>
      <AnalyticsPanel :title="t('platform.analytics.mobile.byPlatform')">
        <BarMeters :items="platformMeters" :selectable="false" :loading="loading && !data" :empty-title="t('platform.analytics.shared.noData')" />
      </AnalyticsPanel>
    </div>

    <AnalyticsPanel :title="t('platform.analytics.shared.definitions')">
      <div class="grid gap-2 md:grid-cols-2">
        <AnalyticsDefinitionNote v-for="(note, key) in data?.definitions ?? {}" :key="key" :text="note" />
        <AnalyticsDefinitionNote v-if="!data" :text="t('platform.analytics.mobile.description')" />
      </div>
    </AnalyticsPanel>
  </AnalyticsReportPage>
</template>
