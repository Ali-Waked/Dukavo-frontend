<script setup lang="ts">
import { computed } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsReportPage from '@/components/analytics/AnalyticsReportPage.vue'
import StatCard from '@/components/ui/StatCard.vue'
import { Activity, Eye, RefreshCw, Smartphone, TrendingUp } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAnalyticsReport } from '@/composables/useAnalyticsReport'
import { fetchAnalyticsReport } from '@/services/platformAnalyticsService'
import { downloadAnalyticsCsv, analyticsCsv } from '@/utils/analyticsCsv'
import { formatCurrency, formatNumber, formatPercent } from '@/utils/format'

const { t } = useI18n()
const { data, loading, error, range, from, to, reload, applyRange } = useAnalyticsReport((params) =>
  fetchAnalyticsReport('overview', params),
)

const cards = computed(() => {
  const report = data.value
  if (!report) return []
  return [
    { label: t('platform.analytics.shared.pageViews'), value: formatNumber(report.website.page_views), icon: Eye, hint: t('platform.analytics.shared.current') },
    { label: t('platform.analytics.shared.uniqueVisitors'), value: formatNumber(report.website.unique_visitors), icon: Activity, hint: t('platform.analytics.overview.uniqueHint') },
    { label: t('platform.analytics.shared.sessions'), value: formatNumber(report.website.sessions), icon: RefreshCw, hint: t('platform.analytics.shared.current') },
    { label: t('platform.analytics.shared.completionRate'), value: formatPercent(report.conversion.completion_rate), icon: TrendingUp, hint: t('platform.analytics.overview.registrations') + ': ' + formatNumber(report.conversion.registration_completed) },
  ]
})

const growthCards = computed(() => {
  const growth = data.value?.growth
  if (!growth) return []
  return [
    { key: 'tenants_created', value: formatNumber(growth.tenants_created) },
    { key: 'users_registered', value: formatNumber(growth.users_registered) },
    { key: 'stores_created', value: formatNumber(growth.stores_created) },
  ]
})

const gmv = computed(() => Object.entries(data.value?.growth.gmv_by_currency ?? {}))

function exportCsv(): void {
  const report = data.value
  if (!report) return
  const rows = [
    [t('platform.analytics.shared.pageViews'), report.website.page_views],
    [t('platform.analytics.shared.uniqueVisitors'), report.website.unique_visitors],
    [t('platform.analytics.shared.sessions'), report.website.sessions],
    [t('platform.analytics.shared.completionRate'), report.conversion.completion_rate],
    [t('platform.analytics.overview.registrations'), report.conversion.registration_completed],
    [t('platform.analytics.overview.installations'), report.mobile.installations],
    [t('platform.analytics.overview.downloadClicks'), report.mobile.download_clicks],
    ...growthCards.value.map((card) => [tDynamicGrowth(card.key), card.value]),
    ...gmv.value.map(([currency, value]) => [`${t('platform.analytics.growth.gmv')} (${currency})`, value]),
  ]
  downloadAnalyticsCsv('analytics-overview.csv', analyticsCsv([t('platform.analytics.shared.metric'), t('platform.analytics.shared.value')], rows))
}

function tDynamicGrowth(key: string): string {
  return t(`platform.analytics.growthCards.${key}` as Parameters<typeof t>[0])
}
</script>

<template>
  <AnalyticsReportPage
    :title="t('pageTitle.platformAnalyticsOverview')"
    :description="t('platform.analytics.overview.description')"
    :loading="loading"
    :error="error"
    :state="data?.analytics_state"
    :read-only="data?.read_only"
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
      <StatCard
        v-for="card in cards"
        :key="card.label"
        :label="card.label"
        :value="card.value"
        :hint="card.hint"
        :icon="card.icon"
        :loading="loading && !data"
      />
    </div>

    <div class="grid gap-4 lg:grid-cols-3">
      <AnalyticsPanel :title="t('platform.analytics.growth.title')" :subtitle="t('platform.analytics.overview.growthHint')">
        <ul class="space-y-3">
          <li v-for="card in growthCards" :key="card.key" class="flex items-center justify-between gap-3 text-sm">
            <span class="text-muted">{{ tDynamicGrowth(card.key) }}</span>
            <span class="font-semibold tabular-nums text-ink">{{ card.value }}</span>
          </li>
        </ul>
        <div v-if="gmv.length" class="mt-4 border-t border-slate-200 pt-4">
          <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {{ t('platform.analytics.growth.gmv') }}
          </p>
          <ul class="space-y-2">
            <li v-for="[currency, value] in gmv" :key="currency" class="flex items-center justify-between gap-3 text-sm">
              <span class="text-muted">{{ currency }}</span>
              <span class="font-semibold tabular-nums text-ink">{{ formatCurrency(value, currency) }}</span>
            </li>
          </ul>
        </div>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.mobile.title')" :subtitle="t('platform.analytics.overview.mobileHint')">
        <div class="space-y-4">
          <div class="flex items-center justify-between gap-3">
            <span class="flex items-center gap-2 text-sm text-muted">
              <Smartphone class="size-4" aria-hidden="true" />
              {{ t('platform.analytics.overview.installations') }}
            </span>
            <span class="text-lg font-semibold tabular-nums text-ink">{{ formatNumber(data?.mobile.installations) }}</span>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="text-sm text-muted">{{ t('platform.analytics.overview.downloadClicks') }}</span>
            <span class="text-lg font-semibold tabular-nums text-ink">{{ formatNumber(data?.mobile.download_clicks) }}</span>
          </div>
        </div>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.shared.definitions')">
        <div class="space-y-2">
          <AnalyticsDefinitionNote :text="data?.definitions?.unique_visitors ?? t('platform.analytics.overview.uniqueHint')" />
          <AnalyticsDefinitionNote :text="data?.definitions?.gmv ?? t('platform.analytics.growth.gmvHint')" />
          <AnalyticsDefinitionNote :text="data?.definitions?.completion_rate ?? t('platform.analytics.funnel.description')" />
        </div>
      </AnalyticsPanel>
    </div>

    <div v-if="!data && !loading" class="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
      {{ t('platform.analytics.shared.noData') }}
    </div>
  </AnalyticsReportPage>
</template>
