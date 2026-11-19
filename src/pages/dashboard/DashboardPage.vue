<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  MessageSquare,
  Package,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import AiInsightsPanel from '@/components/ui/AiInsightsPanel.vue'
import RevenueChart from '@/components/charts/RevenueChart.vue'
import BarMeters, { type MeterItem } from '@/components/charts/BarMeters.vue'
import MiniList, { type MiniListItem } from '@/components/charts/MiniList.vue'
import {
  fetchActionCenter,
  fetchDeadStock,
  fetchOverview,
  fetchRevenue,
  fetchSlowMoving,
  fetchSummary,
  fetchTopProducts,
} from '@/services/dashboardService'
import { askMerchantCopilot, fetchAiAvailability } from '@/services/aiService'
import { fetchLowStock } from '@/services/inventoryService'
import { fetchOrders } from '@/services/orderService'
import { fetchAuditLogs } from '@/services/auditService'
import { fetchStores } from '@/services/storeService'
import { fetchOnboardingProgress } from '@/services/registrationService'
import type {
  DashboardActionItem,
  DashboardOverview,
  DashboardSummary,
  DeadStockItem,
  RevenuePoint,
  SlowMovingItem,
  TopProduct,
} from '@/types/dashboard'
import type { MerchantCopilotAnswer } from '@/types/merchant'
import type { Inventory, Store } from '@/types/catalogue'
import type { Order } from '@/types/commerce'
import type { AuditLog } from '@/types/admin'
import type { OnboardingProgress } from '@/types/registration'
import { statusTone } from '@/utils/status'
import { formatCurrency, formatNumber, formatRelative } from '@/utils/format'
import { activeCurrency } from '@/utils/currency'

/**
 * Merchant command center.
 *
 * Every figure is fetched from the backend (computed in SQL) and rendered here.
 * The UI never invents business metrics, never bypasses permissions, and keeps
 * core operations usable even when AI is unavailable.
 */

type PeriodKey = '1' | '7' | '30' | '90'
type ChartMetric = 'revenue' | 'orders' | 'aov'
type ProductTab = 'units' | 'revenue' | 'slow' | 'none'

const { t } = useI18n()
const { store: auth } = useAuth()
const router = useRouter()

const loading = ref(true)
const scopeLoading = ref(false)
const error = ref<string | null>(null)

const overview = ref<DashboardOverview | null>(null)
const summary = ref<DashboardSummary | null>(null)
const revenue = ref<RevenuePoint[]>([])
const topProductsUnits = ref<TopProduct[]>([])
const topProductsRevenue = ref<TopProduct[]>([])
const deadStock = ref<DeadStockItem[]>([])
const slowMoving = ref<SlowMovingItem[]>([])
const actionCenter = ref<DashboardActionItem[]>([])
const lowStock = ref<Inventory[]>([])
const recentOrders = ref<Order[]>([])
const activity = ref<AuditLog[]>([])
const stores = ref<Store[]>([])

const storeScope = ref<string>('')
const period = ref<PeriodKey>('30')
const chartMetric = ref<ChartMetric>('revenue')
const productTab = ref<ProductTab>('units')

const onboarding = ref<OnboardingProgress | null>(null)
const setupDismissed = ref(false)

// AI copilot quick ask (uses existing merchant-copilot endpoint)
const copilotAvailable = ref<boolean | null>(null)
const copilotQuestion = ref('')
const copilotLoading = ref(false)
const copilotError = ref<string | null>(null)
const copilotAnswer = ref<MerchantCopilotAnswer | null>(null)

const currency = computed(() => auth.activeTenant?.currency ?? overview.value?.context.currency ?? activeCurrency())
const tenantName = computed(() => auth.activeTenant?.name ?? overview.value?.context.tenant ?? '')
const timezone = computed(() => overview.value?.context.timezone ?? auth.user?.timezone ?? null)

const can = (permission: string) => auth.can(permission)
const storeId = computed(() => (storeScope.value === '' ? undefined : Number(storeScope.value)))

const storeOptions = computed(() => [
  { value: '', label: t('dashboard.storeScope') },
  ...stores.value.map((store) => ({ value: String(store.id), label: store.name })),
])

const periodOptions = computed(() => [
  { value: '1', label: t('dashboard.period.today') },
  { value: '7', label: t('dashboard.period.7d') },
  { value: '30', label: t('dashboard.period.30d') },
  { value: '90', label: t('dashboard.period.90d') },
])

const metricOptions = computed(() => [
  { value: 'revenue', label: t('dashboard.metric.revenue') },
  { value: 'orders', label: t('dashboard.metric.orders') },
  { value: 'aov', label: t('dashboard.metric.aov') },
])

const productTabs = computed(() => [
  { key: 'units' as const, label: t('dashboard.productsByUnits') },
  { key: 'revenue' as const, label: t('dashboard.productsByRevenue') },
  { key: 'slow' as const, label: t('dashboard.slowMoving') },
  { key: 'none' as const, label: t('dashboard.noSales') },
])

function hourInTimezone(tz: string | null | undefined): number {
  if (!tz) return new Date().getHours()
  try {
    const parts = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: tz }).formatToParts(new Date())
    const value = Number(parts.find((p) => p.type === 'hour')?.value)
    return Number.isFinite(value) ? value % 24 : new Date().getHours()
  } catch {
    return new Date().getHours()
  }
}

const firstName = computed(() => (auth.user?.name?.trim() ?? '').split(/\s+/)[0] ?? '')
const greeting = computed(() => {
  const hour = hourInTimezone(auth.user?.timezone)
  if (hour < 12) return t('dashboard.greetingMorning')
  if (hour < 18) return t('dashboard.greetingAfternoon')
  return t('dashboard.greetingEvening')
})
const greetingTitle = computed(() => (firstName.value ? `${greeting.value}, ${firstName.value}` : greeting.value))
const workspaceLabel = computed(() => (tenantName.value ? t('dashboard.workspaceLabel', { name: tenantName.value }) : ''))
const lastUpdated = computed(() =>
  summary.value?.generated_at ? t('dashboard.lastUpdated', { time: formatRelative(summary.value.generated_at) }) : '',
)

/* ----------------------------------------- onboarding */
const setupKey = computed(
  () => `dukavo.setup.dismissed:${auth.activeTenant?.id ?? 'none'}:${onboarding.value?.completed_count ?? 0}`,
)
const showSetup = computed(
  () =>
    onboarding.value !== null &&
    !onboarding.value.is_complete &&
    onboarding.value.progress_percent < 100 &&
    !setupDismissed.value,
)
function dismissSetup(): void {
  setupDismissed.value = true
  try { localStorage.setItem(setupKey.value, '1') } catch { /* ignore */ }
}

/* ----------------------------------------- comparisons */
function comparisonDelta(key: 'revenue_today' | 'orders_today' | 'revenue_month' | 'orders_month'): number | null {
  const c = summary.value?.comparison?.[key]
  if (!c || !c.available || c.delta === null || c.delta === undefined) return null
  return c.delta
}
function comparisonHint(key: 'revenue_today' | 'orders_today' | 'revenue_month' | 'orders_month'): string | undefined {
  const c = summary.value?.comparison?.[key]
  if (!c || !c.available) return t('dashboard.noComparison')
  return t('dashboard.vsPeriod')
}

/* ----------------------------------------- chart mapping */
const chartPoints = computed<RevenuePoint[]>(() => {
  const pts = revenue.value
  if (chartMetric.value === 'revenue') return pts
  if (chartMetric.value === 'orders') {
    return pts.map((p) => ({ ...p, total: p.orders }))
  }
  // AOV
  return pts.map((p) => ({ ...p, total: p.average_order_value ?? (p.orders > 0 ? p.total / p.orders : 0) }))
})
const chartCurrency = computed(() => (chartMetric.value === 'orders' ? '' : currency.value))
const chartOrdersWord = computed(() => (chartMetric.value === 'orders' ? '' : t('orders.items')))

/* ----------------------------------------- product views */
const topProductItems = computed<MeterItem[]>(() => {
  const byRevenue = productTab.value === 'revenue'
  const list = byRevenue ? topProductsRevenue.value : topProductsUnits.value
  const leader = Math.max(1, ...list.map((item) => (byRevenue ? item.revenue : item.units)))
  return list.map((item) => {
    const val = byRevenue ? item.revenue : item.units
    return {
      id: item.product_slug ?? String(item.product_id),
      label: item.name,
      meta: item.sku ?? undefined,
      value: byRevenue ? formatCurrency(item.revenue, currency.value, { compact: true }) : formatNumber(item.units),
      ratio: leader > 0 ? val / leader : 0,
    }
  })
})

const slowMovingItems = computed<MiniListItem[]>(() =>
  slowMoving.value.map((item) => ({
    id: item.product_slug ?? String(item.id),
    title: item.name,
    meta: item.sku ?? undefined,
    trailing: item.never_sold
      ? t('dashboard.neverSold')
      : t('dashboard.daysWithoutSales', { days: item.days_without_sales ?? 0 }),
    trailingTone: 'warning' as const,
  })),
)

const noSalesItems = computed<MiniListItem[]>(() =>
  deadStock.value.map((item) => ({
    id: item.product_slug ?? String(item.id),
    title: item.name,
    meta: item.sku ?? undefined,
    trailing: formatNumber(item.stock),
    trailingTone: 'warning' as const,
  })),
)

const lowStockItems = computed<MiniListItem[]>(() =>
  lowStock.value.map((item) => {
    const available = Math.max(0, (item.quantity ?? 0) - (item.reserved_quantity ?? 0))
    const out = available <= 0
    return {
      id: item.id,
      title: item.product?.name ?? item.variant?.name ?? '—',
      meta: item.store?.name ?? undefined,
      trailing: `${formatNumber(available)} / ${formatNumber(item.low_stock_threshold ?? 0)}`,
      trailingTone: out ? ('danger' as const) : ('warning' as const),
    }
  }),
)

const recentOrderItems = computed<MiniListItem[]>(() =>
  recentOrders.value.map((order) => ({
    id: order.order_number,
    title: `${order.order_number} · ${order.customer_name ?? t('common.none')}`,
    meta: formatCurrency(order.grand_total, order.currency || currency.value),
    trailing: order.status_label ?? String(order.status),
    trailingTone: statusTone(order.status),
  })),
)

const activityItems = computed<MiniListItem[]>(() =>
  activity.value.map((entry) => ({
    id: entry.id,
    title: entry.action_label ?? entry.action ?? '—',
    meta: `${entry.user?.name ?? t('common.none')}${entry.created_at ? ` · ${formatRelative(entry.created_at)}` : ''}`,
  })),
)

function actionLabel(item: DashboardActionItem): string {
  const count = item.count
  switch (item.type) {
    case 'orders_pending': return t('dashboard.action.ordersPending', { count })
    case 'orders_preparing': return t('dashboard.action.ordersPreparing', { count })
    case 'open_conversations': return t('dashboard.action.openConversations', { count })
    case 'out_of_stock': return t('dashboard.action.outOfStock', { count })
    case 'low_stock': return t('dashboard.action.lowStock', { count })
    default: return `${count}`
  }
}
function actionTone(severity: string): 'danger' | 'warning' | 'info' | 'neutral' {
  if (severity === 'critical') return 'danger'
  if (severity === 'warning') return 'warning'
  if (severity === 'info') return 'info'
  return 'neutral'
}

/* ----------------------------------------- loads */
async function loadCopilotAvailability(): Promise<void> {
  if (!can('ai.use')) { copilotAvailable.value = false; return }
  try {
    const useCases = await fetchAiAvailability()
    copilotAvailable.value = useCases.some((u) => u.key === 'merchant_copilot' && u.enabled)
  } catch {
    copilotAvailable.value = false
  }
}

async function loadScoped(): Promise<void> {
  const sid = storeId.value
  const days = Number(period.value)
  const [nextSummary, nextRevenue, nextTopUnits, nextTopRevenue, nextActions, nextSlow, nextDead] = await Promise.all([
    fetchSummary(sid),
    fetchRevenue(days, sid),
    fetchTopProducts(8, sid, 'units'),
    fetchTopProducts(8, sid, 'revenue'),
    can('dashboard.view') ? fetchActionCenter(sid) : Promise.resolve([] as DashboardActionItem[]),
    can('inventory.view') ? fetchSlowMoving(8, sid, Math.max(30, days)) : Promise.resolve([] as SlowMovingItem[]),
    can('inventory.view') ? fetchDeadStock(8) : Promise.resolve([] as DeadStockItem[]),
  ])
  summary.value = nextSummary
  revenue.value = nextRevenue
  topProductsUnits.value = nextTopUnits
  topProductsRevenue.value = nextTopRevenue
  actionCenter.value = nextActions
  slowMoving.value = nextSlow
  deadStock.value = nextDead
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const [nextOverview] = await Promise.all([
      fetchOverview(storeId.value, Number(period.value)),
      stores.value.length === 0 && can('stores.view')
        ? fetchStores({ activeOnly: false }).then((list) => { stores.value = list })
        : Promise.resolve(),
    ])
    overview.value = nextOverview
    if (nextOverview.summary) summary.value = nextOverview.summary
    if (nextOverview.revenue) revenue.value = nextOverview.revenue
    if (nextOverview.top_products) topProductsUnits.value = nextOverview.top_products
    if (nextOverview.top_products_revenue) topProductsRevenue.value = nextOverview.top_products_revenue
    if (nextOverview.action_center) actionCenter.value = nextOverview.action_center
    if (nextOverview.dead_stock) deadStock.value = nextOverview.dead_stock
    if (nextOverview.slow_moving) slowMoving.value = nextOverview.slow_moving

    // Fill anything missing via scoped fetches and load permission-gated lists
    await loadScoped()

    const [low, orders, logs] = await Promise.all([
      can('inventory.view') ? fetchLowStock({ per_page: 8 }) : Promise.resolve(null),
      can('orders.view') ? fetchOrders({ per_page: 8 }) : Promise.resolve(null),
      can('audit.view') ? fetchAuditLogs({ per_page: 8 }) : Promise.resolve(null),
    ])
    lowStock.value = low?.data ?? []
    recentOrders.value = orders?.data ?? []
    activity.value = logs?.data ?? []
  } catch (caught) {
    error.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : (caught instanceof ApiError && caught.message) || t('error.title')
  } finally {
    loading.value = false
  }
}

async function onScopeOrPeriodChange(): Promise<void> {
  scopeLoading.value = true
  error.value = null
  try {
    await loadScoped()
  } catch {
    error.value = t('error.title')
  } finally {
    scopeLoading.value = false
  }
}

async function loadOnboarding(): Promise<void> {
  try {
    onboarding.value = await fetchOnboardingProgress()
    try { setupDismissed.value = localStorage.getItem(setupKey.value) === '1' } catch { setupDismissed.value = false }
  } catch { onboarding.value = null }
}

watch([storeScope, period], () => { void onScopeOrPeriodChange() })

async function askCopilot(question?: string): Promise<void> {
  const q = (question ?? copilotQuestion.value).trim()
  if (!q) { copilotError.value = t('dashboard.aiCopilotNeedQuestion'); return }
  copilotQuestion.value = q
  copilotLoading.value = true
  copilotError.value = null
  copilotAnswer.value = null
  try {
    const days = Number(period.value)
    const until = new Date()
    const from = new Date()
    from.setDate(until.getDate() - Math.max(0, days - 1))
    const toIsoDate = (d: Date) => d.toISOString().slice(0, 10)
    copilotAnswer.value = await askMerchantCopilot({
      question: q,
      store_id: storeId.value ?? null,
      from: toIsoDate(from),
      until: toIsoDate(until),
    })
  } catch (caught) {
    copilotError.value = (caught instanceof ApiError && caught.message) || t('error.title')
  } finally {
    copilotLoading.value = false
  }
}

function openOrder(orderNumber: number | string): void {
  void router.push({ name: 'orders.show', params: { orderNumber: String(orderNumber) } })
}
function navigateTo(to: DashboardActionItem['to']): void {
  void router.push(to as any)
}
function navigateProduct(id: string | number): void {
  if (!id) return
  void router.push({ name: 'catalogue.products.show', params: { slug: String(id) } })
}

onMounted(() => {
  void Promise.all([load(), loadOnboarding(), loadCopilotAvailability()])
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="greetingTitle" :description="workspaceLabel || t('dashboard.subtitle', { tenant: tenantName })">
      <template #actions>
        <div class="flex flex-wrap items-center gap-2">
          <BaseSelect
            v-if="stores.length > 0"
            v-model="storeScope"
            class="w-44"
            :aria-label="t('dashboard.storeScopeLabel')"
            :options="storeOptions"
            :disabled="scopeLoading || loading"
          />
          <BaseSelect
            v-model="period"
            class="w-40"
            :aria-label="t('dashboard.chartPeriod')"
            :options="periodOptions"
            :disabled="scopeLoading || loading"
          />
        </div>
      </template>
    </PageHeader>

    <div v-if="lastUpdated" class="text-caption text-subtle -mt-3">{{ lastUpdated }}</div>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">{{ error }}</BaseAlert>

    <!-- Setup progress -->
    <section
      v-if="showSetup && onboarding"
      class="surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
      :aria-label="t('dashboard.setupTitle')"
    >
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.setupTitle') }}</h2>
          <span class="text-caption tabular-nums text-muted">{{ t('setup.percent', { percent: onboarding.progress_percent }) }}</span>
        </div>
        <p class="mt-0.5 text-small text-muted">{{ t('dashboard.setupBody', { done: onboarding.completed_count, total: onboarding.total_steps }) }}</p>
        <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" :aria-valuenow="onboarding.progress_percent" aria-valuemin="0" aria-valuemax="100">
          <div class="h-full rounded-full bg-brand-600 transition-[width]" :style="{ width: `${onboarding.progress_percent}%` }" />
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <BaseButton variant="ghost" size="sm" @click="dismissSetup">{{ t('setup.dismiss') }}</BaseButton>
        <BaseButton :icon="ArrowRight" to="/setup">{{ t('dashboard.setupAction') }}</BaseButton>
      </div>
    </section>

    <!-- Action center -->
    <section class="surface p-5" :aria-label="t('dashboard.needsAttention')">
      <div class="flex items-center gap-2 mb-3">
        <span class="grid size-8 place-items-center rounded-lg bg-warning-soft text-warning-ink"><AlertTriangle class="size-4" aria-hidden="true" /></span>
        <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.needsAttention') }}</h2>
      </div>
      <div v-if="loading" class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div v-for="i in 4" :key="i" class="h-12 shimmer rounded-lg" />
      </div>
      <p v-else-if="actionCenter.length === 0" class="text-small text-muted">{{ t('dashboard.needsAttentionEmpty') }}</p>
      <ul v-else class="grid grid-cols-1 gap-2 lg:grid-cols-2">
        <li v-for="item in actionCenter" :key="item.type" class="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-1 px-3 py-2.5">
          <div class="flex items-center gap-2 min-w-0">
            <BaseBadge :tone="actionTone(item.severity)" size="sm">{{ item.severity }}</BaseBadge>
            <span class="text-sm text-ink truncate">{{ actionLabel(item) }}</span>
          </div>
          <BaseButton size="sm" variant="secondary" @click="navigateTo(item.to)">{{ t('dashboard.action.review') }}</BaseButton>
        </li>
      </ul>
    </section>

    <!-- Financial performance -->
    <section :aria-label="t('dashboard.financialPerformance')">
      <h2 class="text-h4 font-semibold text-ink mb-3">{{ t('dashboard.financialPerformance') }}</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard :label="t('dashboard.revenueToday')" :value="formatCurrency(summary?.revenue_today, currency)" :icon="Wallet" :loading="loading" :delta="comparisonDelta('revenue_today')" :delta-label="comparisonHint('revenue_today')" />
        <StatCard :label="t('dashboard.revenueMonth')" :value="formatCurrency(summary?.revenue_month, currency)" :icon="TrendingUp" :loading="loading" :delta="comparisonDelta('revenue_month')" :delta-label="comparisonHint('revenue_month')" />
        <StatCard :label="t('dashboard.averageOrder')" :value="formatCurrency(summary?.average_order_value, currency)" :icon="CircleDollarSign" :loading="loading" :hint="t('dashboard.revenueDefinition')" />
        <StatCard :label="t('dashboard.ordersToday')" :value="formatNumber(summary?.orders_today)" :icon="ShoppingCart" :loading="loading" :delta="comparisonDelta('orders_today')" :delta-label="comparisonHint('orders_today')" />
      </div>
    </section>

    <!-- Orders/customers + inventory health -->
    <div class="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <section class="surface p-5" :aria-label="t('dashboard.ordersCustomers')">
        <h2 class="text-h4 font-semibold text-ink mb-3">{{ t('dashboard.ordersCustomers') }}</h2>
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-lg border border-line bg-surface-1 p-3"><p class="text-small text-muted">{{ t('dashboard.awaitingFulfilment') }}</p><p class="text-h3 font-semibold tabular-nums text-ink mt-1">{{ formatNumber(summary?.awaiting_fulfilment) }}</p></div>
          <div class="rounded-lg border border-line bg-surface-1 p-3"><p class="text-small text-muted">{{ t('dashboard.openConversations') }}</p><p class="text-h3 font-semibold tabular-nums text-ink mt-1">{{ formatNumber(summary?.open_conversations) }}</p></div>
          <div class="rounded-lg border border-line bg-surface-1 p-3"><p class="text-small text-muted">{{ t('dashboard.activeCustomers') }}</p><p class="text-h3 font-semibold tabular-nums text-ink mt-1">{{ formatNumber(summary?.active_customers) }}</p></div>
          <div class="rounded-lg border border-line bg-surface-1 p-3"><p class="text-small text-muted">{{ t('dashboard.ordersMonth') }}</p><p class="text-h3 font-semibold tabular-nums text-ink mt-1">{{ formatNumber(summary?.orders_month) }}</p></div>
        </div>
      </section>
      <section class="surface p-5" :aria-label="t('dashboard.inventoryHealth')">
        <h2 class="text-h4 font-semibold text-ink mb-3">{{ t('dashboard.inventoryHealth') }}</h2>
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-lg border border-line bg-surface-1 p-3"><p class="text-small text-muted">{{ t('dashboard.lowStockItems') }}</p><p class="text-h3 font-semibold tabular-nums text-ink mt-1">{{ formatNumber(summary?.low_stock_items) }}</p></div>
          <div class="rounded-lg border border-line bg-surface-1 p-3"><p class="text-small text-muted">{{ t('dashboard.outOfStockItems') }}</p><p class="text-h3 font-semibold tabular-nums text-ink mt-1">{{ formatNumber(summary?.out_of_stock_items ?? 0) }}</p></div>
        </div>
      </section>
    </div>

    <!-- AI Copilot quick ask + AI Insights -->
    <div class="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <section v-if="can('ai.use')" class="surface p-5" :aria-label="t('dashboard.aiCopilotTitle')">
        <div class="flex items-center gap-2 mb-1">
          <span class="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand-ink"><Sparkles class="size-4" aria-hidden="true" /></span>
          <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.aiCopilotTitle') }}</h2>
        </div>
        <p class="text-small text-muted mb-3">{{ t('dashboard.aiCopilotDesc') }}</p>

        <template v-if="copilotAvailable === false">
          <p class="text-small text-muted">{{ t('dashboard.aiCopilotDisabled') }}</p>
        </template>
        <template v-else>
          <div class="flex flex-wrap gap-2 mb-3">
            <button v-for="q in [t('dashboard.aiCopilotQ1'), t('dashboard.aiCopilotQ2'), t('dashboard.aiCopilotQ3'), t('dashboard.aiCopilotQ4')]" :key="q" type="button" class="rounded-full border border-line bg-surface-1 px-3 py-1 text-caption text-muted hover:text-ink hover:border-brand-300" @click="askCopilot(q)">{{ q }}</button>
          </div>
          <div class="flex gap-2">
            <BaseInput v-model="copilotQuestion" class="flex-1" :placeholder="t('dashboard.aiCopilotPlaceholder')" @keyup.enter="askCopilot()" />
            <BaseButton :loading="copilotLoading" :disabled="copilotLoading" @click="askCopilot()">{{ t('dashboard.aiCopilotAsk') }}</BaseButton>
          </div>
          <BaseAlert v-if="copilotError" class="mt-3" tone="danger" dismissible @dismiss="copilotError = null">{{ copilotError }}</BaseAlert>
          <div v-if="copilotAnswer" class="mt-4 space-y-3 rounded-lg border border-line bg-surface-1 p-3">
            <div>
              <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('dashboard.aiCopilotAnswer') }}</h3>
              <p class="mt-1 text-sm text-ink whitespace-pre-line">{{ copilotAnswer.answer }}</p>
            </div>
            <div v-if="copilotAnswer.action_previews?.length" >
              <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('dashboard.aiCopilotActions') }}</h3>
              <ul class="mt-1 space-y-1 text-small text-muted">
                <li v-for="(a, i) in copilotAnswer.action_previews" :key="i">• {{ a.label }} — {{ a.reason }}</li>
              </ul>
            </div>
            <div v-if="copilotAnswer.missing_or_insufficient?.length || copilotAnswer.data_gaps?.length">
              <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('dashboard.aiCopilotGaps') }}</h3>
              <p class="mt-1 text-small text-muted">{{ [...(copilotAnswer.missing_or_insufficient || []), ...(copilotAnswer.data_gaps || [])].join(' · ') }}</p>
            </div>
          </div>
        </template>
      </section>

      <AiInsightsPanel v-if="can('ai.use')" scope="tenant" :store-id="storeId" />
    </div>

    <!-- Revenue + Product performance -->
    <div class="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <section class="surface xl:col-span-2" :aria-label="t('dashboard.revenueOverview')">
        <header class="flex flex-col gap-3 px-5 pt-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.revenueOverview') }}</h2>
            <p class="mt-0.5 text-small text-muted">{{ t('dashboard.revenueOverviewDesc', { days: period }) }}</p>
          </div>
          <BaseSelect v-model="chartMetric" class="w-44" :aria-label="t('dashboard.chartMetric')" :options="metricOptions" />
        </header>
        <div class="px-5 pb-5 pt-4">
          <RevenueChart
            :points="chartPoints"
            :currency="currency"
            :loading="loading || scopeLoading"
            :dashboard-no-revenue="t('dashboard.noRevenueYet')"
            :aria-label="t('dashboard.revenueOverview')"
            :orders-word="chartMetric === 'revenue' ? t('orders.items') : ''"
            :value-mode="chartMetric === 'orders' ? 'count' : 'currency'"
          />
        </div>
      </section>

      <section class="surface p-5" :aria-label="t('dashboard.productPerformance')">
        <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.productPerformance') }}</h2>
        <div class="mt-3 flex flex-wrap gap-1.5">
          <button
            v-for="tab in productTabs"
            :key="tab.key"
            type="button"
            class="rounded-md px-2.5 py-1 text-caption font-medium border"
            :class="productTab === tab.key ? 'bg-brand-soft text-brand-ink border-brand-300' : 'bg-surface-1 text-muted border-line'"
            @click="productTab = tab.key"
          >{{ tab.label }}</button>
        </div>
        <div class="mt-4">
          <BarMeters
            v-if="productTab === 'units' || productTab === 'revenue'"
            :items="topProductItems"
            :loading="loading || scopeLoading"
            :empty-title="t('dashboard.noOrdersYet')"
            :empty-description="t('dashboard.noOrdersHint')"
            @select="navigateProduct"
          />
          <MiniList
            v-else-if="productTab === 'slow'"
            :items="slowMovingItems"
            :loading="loading || scopeLoading"
            :empty-title="t('common.noResults')"
            @select="navigateProduct"
          />
          <MiniList
            v-else
            :items="noSalesItems"
            :loading="loading || scopeLoading"
            :selectable="true"
            :empty-title="t('common.noResults')"
            @select="navigateProduct"
          />
        </div>
      </section>
    </div>

    <!-- Recent orders + low stock/out of stock -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section v-if="can('orders.view')" class="surface p-5" :aria-label="t('dashboard.recentOrders')">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.recentOrders') }}</h2>
          <BaseButton variant="link" size="sm" to="/orders">{{ t('dashboard.viewAllOrders') }}</BaseButton>
        </div>
        <div class="mt-3">
          <MiniList :items="recentOrderItems" :loading="loading" :empty-title="t('dashboard.noOrdersYet')" :empty-description="t('dashboard.noOrdersHint')" @select="openOrder" />
        </div>
      </section>

      <section v-if="can('inventory.view')" class="surface p-5" :aria-label="t('dashboard.lowStock')">
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.lowStock') }}</h2>
            <p class="mt-0.5 text-small text-muted">{{ t('dashboard.lowStockDesc') }}</p>
          </div>
          <BaseButton variant="link" size="sm" to="/inventory">{{ t('common.all') }}</BaseButton>
        </div>
        <div class="mt-3">
          <MiniList :items="lowStockItems" :loading="loading" :empty-title="t('common.noResults')" @select="(id) => router.push({ name: 'inventory.index', query: { item: String(id) } })" />
        </div>
      </section>
    </div>

    <!-- Activity -->
    <section v-if="can('audit.view')" class="surface p-5" :aria-label="t('dashboard.recentActivity')">
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <span class="grid size-8 place-items-center rounded-lg bg-surface-2 text-muted"><Activity class="size-4" aria-hidden="true" /></span>
          <h2 class="text-h4 font-semibold text-ink">{{ t('dashboard.recentActivity') }}</h2>
        </div>
        <BaseButton variant="link" size="sm" to="/audit">{{ t('dashboard.activityViewAll') }}</BaseButton>
      </div>
      <div class="mt-3">
        <MiniList :items="activityItems" :loading="loading" :selectable="false" :empty-title="t('dashboard.noActivity')" :empty-description="t('dashboard.noActivityHint')" />
      </div>
    </section>
  </div>
</template>