<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Activity,
  AlertTriangle,
  Bot,
  CalendarDays,
  CircleCheck,
  Clock,
  CreditCard,
  Inbox,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  type LucideIcon,
} from '@/components/icons'
import { currentLocale, hasMessage, tDynamic, useI18n, type MessageKey } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import TrendChart, { type TrendSeries } from '@/components/charts/TrendChart.vue'
import MiniList, { type MiniListItem } from '@/components/charts/MiniList.vue'
import CommandSection, { type CommandSectionState } from '@/components/platform/CommandSection.vue'
import {
  fetchPlatformCommandCenter,
  type PlatformCommandCenter,
  type PlatformCommandKpi,
  type PlatformCommandRangeKey,
} from '@/services/platformService'
import { formatDate, formatDateTime, formatNumber, formatRelative } from '@/utils/format'

/**
 * The platform owner's executive command center.
 *
 * One backend request returns independently resolved sections. No figure here is
 * calculated from guesswork: totals, in-period counts and comparison windows are
 * all returned by the aggregation service, and health is read from stored probe
 * results only. A failed section stays visibly failed instead of rendering an
 * empty-looking success.
 */

const { t } = useI18n()

const RANGE_KEYS: PlatformCommandRangeKey[] = [
  'today',
  '7d',
  '30d',
  '90d',
  'this_month',
  'last_month',
  'custom',
]

const RANGE_LABEL: Record<PlatformCommandRangeKey, MessageKey> = {
  today: 'platform.command.rangeToday',
  '7d': 'platform.command.range7d',
  '30d': 'platform.command.range30d',
  '90d': 'platform.command.range90d',
  '12m': 'platform.command.range12m',
  this_month: 'platform.command.rangeThisMonth',
  last_month: 'platform.command.rangeLastMonth',
  custom: 'platform.command.rangeCustom',
}

const KPI_ICONS: Record<string, LucideIcon> = {
  tenants: Layers,
  users: Users,
  stores: Layers,
  subscriptions: CreditCard,
  ai_requests: Sparkles,
  ai_actions: Bot,
  contacts: Inbox,
}

const COLORS = {
  brand: 'var(--color-brand-700)',
  info: 'var(--color-info)',
  accent: 'var(--color-accent-700)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
}

function localDateInput(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const range = ref<PlatformCommandRangeKey>('30d')
const customFrom = ref('')
const customTo = ref('')
const payload = ref<PlatformCommandCenter | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const rangeError = ref<string | null>(null)
const generatedAt = ref<Date | null>(null)

const rangeOptions = computed(() =>
  RANGE_KEYS.map((key) => ({ value: key, label: t(RANGE_LABEL[key]) })),
)

const initialLoading = computed(() => loading.value && payload.value === null)

function sectionState(key: keyof PlatformCommandCenter['sections']): CommandSectionState {
  if (loadError.value !== null) {
    return 'failed'
  }

  const section = payload.value?.sections[key]

  if (!section || section.data === null) {
    return section?.state === 'unauthorized' ? 'unauthorized' : 'unavailable'
  }

  return section.state
}

const meta = computed(() => payload.value?.meta ?? null)
const kpis = computed(() => payload.value?.sections.kpis.data ?? [])
const growth = computed(() => payload.value?.sections.growth.data ?? null)
const health = computed(() => payload.value?.sections.health.data ?? [])
const activity = computed(() => payload.value?.sections.activity.data?.items ?? [])
const tenants = computed(() => payload.value?.sections.tenants.data ?? null)
const ai = computed(() => payload.value?.sections.ai.data ?? null)
const integrations = computed(() => payload.value?.sections.integrations.data ?? null)
const attention = computed(() => payload.value?.sections.attention.data ?? [])
const actions = computed(() => payload.value?.sections.actions.data ?? [])

/* -------------------------------------------------------------- header text */

const todayLabel = computed(() =>
  new Intl.DateTimeFormat(currentLocale.value, { dateStyle: 'full' }).format(new Date()),
)

const lastUpdatedLabel = computed(() =>
  generatedAt.value ? formatDateTime(generatedAt.value) : t('common.none'),
)

const periodLabel = computed(() => {
  const window = meta.value?.range
  if (!window) {
    return ''
  }
  return t('platform.command.periodRange', { from: formatDate(window.from), until: formatDate(window.until) })
})

const comparisonLabel = computed(() => {
  const window = meta.value?.range
  if (!window || !meta.value?.comparison_available) {
    return ''
  }
  return t('platform.command.comparisonRange', {
    from: formatDate(window.previous_from),
    until: formatDate(window.previous_until),
  })
})

/* --------------------------------------------------------------- validation */

function validateCustomRange(): boolean {
  rangeError.value = null

  if (range.value !== 'custom') {
    return true
  }

  if (!customFrom.value || !customTo.value) {
    rangeError.value = t('platform.command.rangeInvalid')
    return false
  }

  if (customTo.value < customFrom.value) {
    rangeError.value = t('platform.command.rangeInvalid')
    return false
  }

  const start = new Date(`${customFrom.value}T00:00:00`)
  const end = new Date(`${customTo.value}T00:00:00`)
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1

  if (!Number.isFinite(days) || days < 1 || days > 365) {
    rangeError.value = t('platform.command.rangeTooLong')
    return false
  }

  return true
}

/* --------------------------------------------------------------------- load */

async function load(): Promise<void> {
  if (!validateCustomRange()) {
    return
  }

  const hadPayload = payload.value !== null
  loading.value = true
  loadError.value = null

  try {
    const result = await fetchPlatformCommandCenter(
      range.value === 'custom'
        ? { range: range.value, from: customFrom.value, to: customTo.value }
        : { range: range.value },
    )
    payload.value = result
    generatedAt.value = new Date()
  } catch (exception) {
    if (!hadPayload) {
      payload.value = null
    }
    loadError.value = exception instanceof ApiError ? exception.message : t('error.title')
  } finally {
    loading.value = false
  }
}

function onRangeChange(value: string): void {
  range.value = value as PlatformCommandRangeKey
  rangeError.value = null
  void load()
}

function onCustomDateChange(): void {
  rangeError.value = null
}

onMounted(() => {
  const today = new Date()
  const monthAgo = new Date(today)
  monthAgo.setDate(today.getDate() - 29)
  customFrom.value = localDateInput(monthAgo)
  customTo.value = localDateInput(today)
  void load()
})

/* -------------------------------------------------------------- formatting */

function translateKey(key: string, params?: Record<string, string | number>): string {
  const typed = key as MessageKey
  return hasMessage(typed) ? t(typed, params) : key
}

function bucketLabel(bucket: string, granularity: 'day' | 'month'): string {
  if (granularity === 'month') {
    const [year, month] = bucket.split('-')
    return new Intl.DateTimeFormat(currentLocale.value, { month: 'short', year: 'numeric' }).format(
      new Date(Number(year), Number(month) - 1, 1),
    )
  }
  return formatDate(bucket)
}

function kpiDelta(item: PlatformCommandKpi): number | null {
  if (item.new === null || item.previous_new === null || item.previous_new <= 0) {
    return null
  }
  return ((item.new - item.previous_new) / item.previous_new) * 100
}

function kpiHint(item: PlatformCommandKpi): string | undefined {
  const parts: string[] = []

  if (item.new !== null) {
    parts.push(t('platform.command.newInPeriod', { count: formatNumber(item.new) }))
  }
  if (item.context) {
    parts.push(translateKey(item.context.key, item.context.params))
  }

  return parts.length > 0 ? parts.join(' · ') : undefined
}

function statusPillClass(status: string): string {
  switch (status) {
    case 'operational':
      return 'bg-success-soft text-success-ink'
    case 'degraded':
      return 'bg-warning-soft text-warning-ink'
    case 'unavailable':
      return 'bg-danger-soft text-danger-ink'
    case 'not_configured':
      return 'bg-info-soft text-info-ink'
    default:
      return 'bg-surface-2 text-muted'
  }
}

function severityClass(severity: string): string {
  switch (severity) {
    case 'critical':
    case 'high':
      return 'bg-danger-soft text-danger-ink'
    case 'medium':
      return 'bg-warning-soft text-warning-ink'
    default:
      return 'bg-info-soft text-info-ink'
  }
}

function valueStatusClass(status: string | null): string {
  if (status === 'active' || status === 'operational' || status === 'executed') {
    return 'bg-success-soft text-success-ink'
  }
  if (status === 'suspended' || status === 'expired' || status === 'failed' || status === 'past_due') {
    return 'bg-danger-soft text-danger-ink'
  }
  return 'bg-surface-2 text-muted'
}

/* ------------------------------------------------------------------- charts */

const growthLabels = computed(() =>
  (growth.value?.series ?? []).map((point) => bucketLabel(point.bucket, growth.value?.bucket ?? 'day')),
)

const growthSeries = computed<TrendSeries[]>(() => {
  const points = growth.value?.series ?? []
  return [
    {
      key: 'tenants',
      label: t('platform.command.series.tenants'),
      color: COLORS.brand,
      values: points.map((point) => point.tenants),
    },
    {
      key: 'users',
      label: t('platform.command.series.users'),
      color: COLORS.info,
      values: points.map((point) => point.users),
    },
    {
      key: 'contacts',
      label: t('platform.command.series.contacts'),
      color: COLORS.warning,
      values: points.map((point) => point.contact_messages),
    },
    {
      key: 'newsletter',
      label: t('platform.command.series.newsletter'),
      color: COLORS.accent,
      values: points.map((point) => point.newsletter_subscribers),
    },
  ]
})

const aiLabels = computed(() =>
  (growth.value?.ai ?? []).map((point) => bucketLabel(point.bucket, growth.value?.bucket ?? 'day')),
)

const aiSeries = computed<TrendSeries[]>(() => {
  const points = growth.value?.ai ?? []
  return [
    {
      key: 'attempts',
      label: t('platform.command.ai.attempts'),
      color: COLORS.brand,
      values: points.map((point) => point.attempts),
    },
    {
      key: 'failures',
      label: t('platform.command.ai.failures'),
      color: COLORS.danger,
      values: points.map((point) => point.failures),
    },
  ]
})

/* -------------------------------------------------------------------- lists */

const activityItems = computed<MiniListItem[]>(() =>
  activity.value.map((entry) => ({
    id: entry.id,
    title: tDynamic('platform.command.audit', entry.action),
    meta: [
      entry.actor ?? t('platform.command.unknownActor'),
      entry.tenant,
      entry.created_at ? formatRelative(entry.created_at) : null,
    ]
      .filter(Boolean)
      .join(' · '),
    trailing: entry.subject_type ?? undefined,
  })),
)

const topTaskItems = computed<MiniListItem[]>(() =>
  (ai.value?.top_tasks ?? []).map((task, index) => ({
    id: `${task.task}-${index}`,
    title: task.task,
    meta: t('platform.command.ai.taskMeta', {
      attempts: formatNumber(task.attempts),
      failures: formatNumber(task.failures),
    }),
    trailing: formatNumber(task.attempts),
  })),
)

const healthCounts = computed(() => {
  const counts = {
    operational: 0,
    degraded: 0,
    unavailable: 0,
    not_configured: 0,
    unknown: 0,
  }

  for (const item of health.value) {
    counts[item.status] += 1
  }

  return counts
})

const integrationCheckCounts = computed(() => {
  const checks = integrations.value?.checks
  if (!checks) {
    return []
  }

  return [
    { status: 'operational', count: checks.operational },
    { status: 'degraded', count: checks.degraded },
    { status: 'unavailable', count: checks.unavailable },
    { status: 'not_configured', count: checks.not_configured },
    { status: 'unknown', count: checks.unknown },
  ]
})

const attentionEmpty = computed(
  () => sectionState('attention') === 'ready' && attention.value.length === 0,
)
const tenantsEmpty = computed(
  () =>
    sectionState('tenants') === 'ready' &&
    (tenants.value?.recent.length ?? 0) === 0 &&
    (tenants.value?.attention.length ?? 0) === 0,
)
const activityEmpty = computed(
  () => sectionState('activity') === 'ready' && activity.value.length === 0,
)
const integrationsEmpty = computed(() => {
  const data = integrations.value
  return (
    sectionState('integrations') === 'ready' &&
    data !== null &&
    data.checks.total === 0 &&
    data.connections.total === 0 &&
    data.payments.total === 0
  )
})
</script>

<template>
  <div class="space-y-6">
    <div>
      <PageHeader
        :title="t('platform.command.title')"
        :description="t('platform.command.subtitle')"
      >
        <template #actions>
          <div class="flex flex-wrap items-center gap-2">
            <BaseButton
              variant="secondary"
              size="sm"
              :icon="RefreshCw"
              :loading="loading"
              :disabled="loading"
              @click="load"
            >
              {{ t('platform.command.refresh') }}
            </BaseButton>
            <BaseSelect
              class="w-48"
              :model-value="range"
              :label="t('platform.command.range')"
              :options="rangeOptions"
              :disabled="loading"
              @update:model-value="onRangeChange"
            />
          </div>
        </template>
      </PageHeader>

      <div class="surface mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <span class="inline-flex items-center gap-2 text-small text-muted">
          <CalendarDays class="size-4 text-brand-ink" aria-hidden="true" />
          {{ todayLabel }}
        </span>
        <span class="inline-flex items-center gap-2 text-small text-muted">
          <Clock class="size-4 text-brand-ink" aria-hidden="true" />
          {{ t('platform.command.lastUpdated', { value: lastUpdatedLabel }) }}
        </span>
        <span v-if="periodLabel" class="inline-flex items-center gap-2 text-small text-muted">
          <Activity class="size-4 text-brand-ink" aria-hidden="true" />
          {{ t('platform.command.periodLabel', { range: periodLabel }) }}
        </span>
        <span v-if="comparisonLabel" class="inline-flex items-center gap-2 text-small text-subtle">
          <TrendingUp class="size-4" aria-hidden="true" />
          {{ t('platform.command.comparison', { range: comparisonLabel }) }}
        </span>
        <span v-else-if="meta" class="text-small text-subtle">
          {{ t('platform.command.comparisonUnavailable') }}
        </span>
        <span v-if="meta?.timezone" class="text-caption text-subtle">
          {{ t('platform.command.timezone', { value: meta.timezone }) }}
        </span>
      </div>
    </div>

    <BaseAlert v-if="rangeError" tone="warning" :title="t('platform.command.range')">
      {{ rangeError }}
    </BaseAlert>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ loadError }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div v-if="range === 'custom'" class="surface grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
      <BaseInput
        v-model="customFrom"
        type="date"
        :label="t('platform.command.from')"
        :max="customTo || undefined"
        :disabled="loading"
        @update:model-value="onCustomDateChange"
      />
      <BaseInput
        v-model="customTo"
        type="date"
        :label="t('platform.command.to')"
        :min="customFrom || undefined"
        :disabled="loading"
        @update:model-value="onCustomDateChange"
      />
    </div>

    <!-- Headline figures: lifetime totals, with the in-period change labelled. -->
    <section :aria-label="t('platform.command.kpiTitle')">
      <div
        v-if="sectionState('kpis') === 'failed'"
        class="surface p-5 text-small text-danger-ink"
      >
        {{ t('platform.command.sectionFailed') }}
      </div>
      <div
        v-else-if="sectionState('kpis') !== 'ready'"
        class="surface p-5 text-small text-muted"
      >
        {{ t('platform.command.sectionUnavailable') }}
      </div>
      <BaseEmptyState
        v-else-if="kpis.length === 0"
        compact
        :title="t('platform.command.kpiEmpty')"
      />
      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          v-for="item in kpis"
          :key="item.key"
          :label="tDynamic('platform.command.kpi', item.key)"
          :value="formatNumber(item.value)"
          :delta="kpiDelta(item)"
          :hint="kpiHint(item)"
          :higher-is-better="item.key !== 'contacts'"
          :icon="KPI_ICONS[item.key] ?? Activity"
          :loading="initialLoading"
        />
      </div>
    </section>

    <div class="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <CommandSection
        class="xl:col-span-2"
        :title="t('platform.command.health.title')"
        :description="t('platform.command.health.description')"
        :state="sectionState('health')"
        :loading="initialLoading"
        :empty="health.length === 0"
        :empty-title="t('platform.command.health.empty')"
        :icon="ShieldCheck"
      >
        <div class="flex flex-wrap gap-2">
          <span
            v-for="(count, status) in healthCounts"
            :key="status"
            class="rounded-md px-2 py-1 text-caption font-semibold"
            :class="statusPillClass(String(status))"
          >
            {{ tDynamic('platform.command.status', status) }} · {{ formatNumber(count) }}
          </span>
        </div>

        <ul class="mt-4 divide-y divide-line">
          <li
            v-for="item in health"
            :key="item.key"
            class="flex flex-wrap items-center justify-between gap-2 py-2.5"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium text-ink">
                {{ tDynamic('platform.command.check', item.key) }}
              </p>
              <p v-if="item.checked_at" class="text-caption text-subtle">
                {{ t('platform.command.checkedAt', { value: formatRelative(item.checked_at) }) }}
              </p>
            </div>
            <span class="rounded-md px-2 py-0.5 text-caption font-semibold" :class="statusPillClass(item.status)">
              {{ tDynamic('platform.command.status', item.status) }}
            </span>
          </li>
        </ul>

        <p class="mt-3 border-t border-line pt-3 text-caption text-subtle">
          {{ t('platform.command.health.note') }}
        </p>
      </CommandSection>

      <CommandSection
        :title="t('platform.command.attention.title')"
        :description="t('platform.command.attention.description')"
        :state="sectionState('attention')"
        :loading="initialLoading"
        :empty="attentionEmpty"
        :empty-title="t('platform.command.attention.empty')"
        :empty-description="t('platform.command.attention.emptyHint')"
        :icon="AlertTriangle"
      >
        <ul class="space-y-2">
          <li v-for="item in attention" :key="item.key">
            <RouterLink
              :to="item.to"
              class="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5 transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <span class="min-w-0 text-sm text-ink">
                {{ translateKey(`platform.command.attention.${item.key}`) }}
              </span>
              <span class="flex shrink-0 items-center gap-2">
                <span class="text-h4 font-semibold tabular-nums text-ink">{{ formatNumber(item.count) }}</span>
                <span class="rounded-md px-2 py-0.5 text-caption font-semibold" :class="severityClass(item.severity)">
                  {{ tDynamic('platform.command.severity', item.severity) }}
                </span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </CommandSection>
    </div>

    <CommandSection
      :title="t('platform.command.growth.title')"
      :description="t('platform.command.growth.description', { bucket: t(growth?.bucket === 'month' ? 'platform.command.bucketMonth' : 'platform.command.bucketDay') })"
      :state="sectionState('growth')"
      :loading="initialLoading"
      :icon="TrendingUp"
    >
      <div class="grid grid-cols-1 gap-6 2xl:grid-cols-2">
        <div>
          <h3 class="text-sm font-semibold text-ink">{{ t('platform.command.growth.chart') }}</h3>
          <p class="mt-0.5 text-caption text-muted">{{ t('platform.command.growth.chartHint') }}</p>
          <div class="mt-3">
            <TrendChart
              :labels="growthLabels"
              :series="growthSeries"
              :loading="initialLoading"
              :aria-label="t('platform.command.growth.chart')"
              :empty-title="t('platform.command.seriesEmpty')"
              :empty-description="t('platform.command.seriesEmptyHint')"
              :hidden-title="t('platform.command.seriesHidden')"
              :hidden-description="t('platform.command.seriesHiddenHint')"
              toggleable
            />
          </div>
        </div>
        <div v-if="sectionState('ai') === 'ready'">
          <h3 class="text-sm font-semibold text-ink">{{ t('platform.command.ai.chart') }}</h3>
          <p class="mt-0.5 text-caption text-muted">{{ t('platform.command.ai.chartHint') }}</p>
          <div class="mt-3">
            <TrendChart
              :labels="aiLabels"
              :series="aiSeries"
              :loading="initialLoading"
              :aria-label="t('platform.command.ai.chart')"
              :empty-title="t('platform.command.seriesEmpty')"
              :empty-description="t('platform.command.seriesEmptyHint')"
              :hidden-title="t('platform.command.seriesHidden')"
              :hidden-description="t('platform.command.seriesHiddenHint')"
              toggleable
            />
          </div>
        </div>
      </div>
    </CommandSection>

    <div class="grid grid-cols-1 gap-6 2xl:grid-cols-2">
      <CommandSection
        :title="t('platform.command.tenants.title')"
        :description="t('platform.command.tenants.description')"
        :state="sectionState('tenants')"
        :loading="initialLoading"
        :empty="tenantsEmpty"
        :empty-title="t('platform.command.tenants.empty')"
        :empty-description="t('platform.command.tenants.emptyHint')"
        :icon="Layers"
      >
        <template #actions>
          <BaseButton variant="link" size="sm" to="/tenants">
            {{ t('platform.command.viewAll') }}
          </BaseButton>
        </template>

        <div class="grid grid-cols-3 gap-3">
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.tenants.suspended') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ formatNumber(tenants?.counts.suspended ?? 0) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.tenants.expired') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ tenants?.counts.expired === null || tenants?.counts.expired === undefined ? '—' : formatNumber(tenants.counts.expired) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.tenants.expiring') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ tenants?.counts.expiring_soon === null || tenants?.counts.expiring_soon === undefined ? '—' : formatNumber(tenants.counts.expiring_soon) }}
            </p>
          </div>
        </div>

        <h3 class="mt-5 text-sm font-semibold text-ink">{{ t('platform.command.tenants.recent') }}</h3>
        <ul class="mt-2 divide-y divide-line">
          <li
            v-for="item in tenants?.recent ?? []"
            :key="item.id"
            class="flex flex-wrap items-center justify-between gap-2 py-2.5"
          >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-ink">{{ item.name }}</p>
              <p v-if="item.created_at" class="text-caption text-subtle">
                {{ t('platform.command.createdAt', { value: formatDate(item.created_at) }) }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span v-if="item.subscription_status" class="rounded-md px-2 py-0.5 text-caption font-semibold" :class="valueStatusClass(item.subscription_status)">
                {{ tDynamic('status.subscription', item.subscription_status) }}
              </span>
              <span class="rounded-md px-2 py-0.5 text-caption font-semibold" :class="valueStatusClass(item.tenant_status)">
                {{ tDynamic('status.tenant', item.tenant_status) }}
              </span>
            </div>
          </li>
        </ul>

        <template v-if="(tenants?.attention.length ?? 0) > 0">
          <h3 class="mt-5 text-sm font-semibold text-ink">{{ t('platform.command.tenants.attention') }}</h3>
          <ul class="mt-2 space-y-2">
            <li
              v-for="item in tenants?.attention ?? []"
              :key="`attention-${item.id}`"
              class="rounded-lg border border-line px-3 py-2.5"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <RouterLink
                  to="/tenants"
                  class="text-sm font-medium text-ink transition hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {{ item.name }}
                </RouterLink>
                <span v-if="item.expires_at" class="text-caption text-subtle">
                  {{ t('platform.command.expiresAt', { value: formatDate(item.expires_at) }) }}
                </span>
              </div>
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                <span
                  v-for="warning in item.warnings"
                  :key="warning"
                  class="rounded-md bg-warning-soft px-2 py-0.5 text-caption font-medium text-warning-ink"
                >
                  {{ translateKey(`platform.command.warning.${warning}`) }}
                </span>
              </div>
            </li>
          </ul>
        </template>
      </CommandSection>

      <CommandSection
        :title="t('platform.command.activity.title')"
        :description="t('platform.command.activity.description')"
        :state="sectionState('activity')"
        :loading="initialLoading"
        :empty="activityEmpty"
        :empty-title="t('platform.command.activity.empty')"
        :empty-description="t('platform.command.activity.emptyHint')"
        :icon="Clock"
      >
        <template #actions>
          <BaseButton variant="link" size="sm" to="/platform/audit">
            {{ t('platform.command.viewAll') }}
          </BaseButton>
        </template>
        <MiniList
          :items="activityItems"
          :loading="initialLoading"
          :selectable="false"
          :empty-title="t('platform.command.activity.empty')"
          :empty-description="t('platform.command.activity.emptyHint')"
        />
      </CommandSection>
    </div>

    <div class="grid grid-cols-1 gap-6 2xl:grid-cols-2">
      <CommandSection
        :title="t('platform.command.ai.title')"
        :description="t('platform.command.ai.description')"
        :state="sectionState('ai')"
        :loading="initialLoading"
        :icon="Bot"
      >
        <template #actions>
          <BaseButton variant="link" size="sm" to="/platform/ai/usage">
            {{ t('platform.command.viewAll') }}
          </BaseButton>
        </template>

        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.ai.requests') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.totals.requests ?? 0) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.ai.successful') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.totals.successful_requests ?? 0) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.ai.failures') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.totals.failures ?? 0) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.ai.tokens') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.totals.tokens ?? 0) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.ai.cost') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.totals.estimated_cost_usd ?? 0, 2) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-2 p-3">
            <p class="text-caption text-muted">{{ t('platform.command.ai.tenants') }}</p>
            <p class="mt-1 text-h4 font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.totals.unique_tenants ?? 0) }}
            </p>
          </div>
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
          <div>
            <dt class="text-caption text-muted">{{ t('platform.command.ai.executed') }}</dt>
            <dd class="text-body font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.actions.executed ?? 0) }}
            </dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.command.ai.pendingApproval') }}</dt>
            <dd class="text-body font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.actions.pending_approval ?? 0) }}
            </dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.command.ai.failedActions') }}</dt>
            <dd class="text-body font-semibold tabular-nums text-ink">
              {{ formatNumber(ai?.actions.failed ?? 0) }}
            </dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.command.ai.providerState') }}</dt>
            <dd class="text-body font-semibold text-ink">
              {{ ai ? tDynamic('platform.command.ai.providerStateValue', ai.providers.state) : '—' }}
            </dd>
          </div>
        </dl>

        <div v-if="(ai?.warnings.length ?? 0) > 0" class="mt-4 flex flex-wrap gap-1.5">
          <span
            v-for="warning in ai?.warnings ?? []"
            :key="warning.key"
            class="rounded-md bg-warning-soft px-2 py-0.5 text-caption font-medium text-warning-ink"
          >
            {{ translateKey(`platform.command.ai.warning.${warning.key}`) }}
          </span>
        </div>

        <h3 class="mt-5 text-sm font-semibold text-ink">{{ t('platform.command.ai.topTasks') }}</h3>
        <div class="mt-2">
          <MiniList
            :items="topTaskItems"
            :loading="initialLoading"
            :selectable="false"
            :empty-title="t('platform.command.ai.noTasks')"
            :empty-description="t('platform.command.ai.noTasksHint')"
          />
        </div>
      </CommandSection>

      <CommandSection
        :title="t('platform.command.integrations.title')"
        :description="t('platform.command.integrations.description')"
        :state="sectionState('integrations')"
        :loading="initialLoading"
        :empty="integrationsEmpty"
        :empty-title="t('platform.command.integrations.empty')"
        :icon="CreditCard"
      >
        <template #actions>
          <BaseButton variant="link" size="sm" to="/platform/integrations">
            {{ t('platform.command.viewAll') }}
          </BaseButton>
        </template>

        <div class="space-y-4">
          <div>
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.command.integrations.checks') }}</h3>
            <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div
                v-for="entry in integrationCheckCounts"
                :key="`check-${entry.status}`"
                class="rounded-lg bg-surface-2 p-2 text-center"
              >
                <p class="text-caption text-muted">{{ tDynamic('platform.command.status', entry.status) }}</p>
                <p class="mt-0.5 text-body font-semibold tabular-nums text-ink">{{ formatNumber(entry.count) }}</p>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <div>
              <h3 class="text-sm font-semibold text-ink">{{ t('platform.command.integrations.connections') }}</h3>
              <dl class="mt-2 space-y-1.5">
                <div class="flex justify-between gap-3">
                  <dt class="text-small text-muted">{{ t('platform.command.integrations.total') }}</dt>
                  <dd class="text-small font-semibold tabular-nums text-ink">{{ formatNumber(integrations?.connections.total ?? 0) }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-small text-muted">{{ t('platform.command.status.operational') }}</dt>
                  <dd class="text-small font-semibold tabular-nums text-ink">{{ formatNumber(integrations?.connections.connected ?? 0) }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-small text-muted">{{ t('platform.command.integrations.failing') }}</dt>
                  <dd class="text-small font-semibold tabular-nums text-ink">{{ formatNumber(integrations?.connections.failing ?? 0) }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-small text-muted">{{ t('platform.command.integrations.notTested') }}</dt>
                  <dd class="text-small font-semibold tabular-nums text-ink">{{ formatNumber(integrations?.connections.not_tested ?? 0) }}</dd>
                </div>
              </dl>
            </div>
            <div>
              <h3 class="text-sm font-semibold text-ink">{{ t('platform.command.integrations.payments') }}</h3>
              <dl class="mt-2 space-y-1.5">
                <div class="flex justify-between gap-3">
                  <dt class="text-small text-muted">{{ t('platform.command.integrations.total') }}</dt>
                  <dd class="text-small font-semibold tabular-nums text-ink">{{ formatNumber(integrations?.payments.total ?? 0) }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-small text-muted">{{ t('platform.command.integrations.offered') }}</dt>
                  <dd class="text-small font-semibold tabular-nums text-ink">{{ formatNumber(integrations?.payments.offered ?? 0) }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-small text-muted">{{ t('platform.command.attentionTitle') }}</dt>
                  <dd class="text-small font-semibold tabular-nums text-ink">{{ formatNumber(integrations?.payments.needs_attention ?? 0) }}</dd>
                </div>
              </dl>
            </div>
          </div>

          <p class="border-t border-line pt-3 text-caption text-subtle">
            {{ t('platform.command.integrations.note') }}
          </p>
        </div>
      </CommandSection>
    </div>

    <CommandSection
      :title="t('platform.command.actions.title')"
      :description="t('platform.command.actions.description')"
      :state="sectionState('actions')"
      :loading="initialLoading"
      :empty="actions.length === 0"
      :empty-title="t('platform.command.actions.empty')"
      :icon="CircleCheck"
    >
      <div class="flex flex-wrap gap-2">
        <BaseButton
          v-for="item in actions"
          :key="item.key"
          variant="secondary"
          size="sm"
          :to="item.to"
        >
          {{ translateKey(`platform.command.action.${item.key}`) }}
        </BaseButton>
      </div>
    </CommandSection>
  </div>
</template>
