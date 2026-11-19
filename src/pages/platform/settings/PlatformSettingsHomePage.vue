<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Database,
  Globe,
  HardDrive,
  HeartPulse,
  History,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  Wrench,
  type LucideIcon,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import {
  isSettingsItemActive,
  visibleSettingsGroups,
  type SettingsNavItem,
} from '@/lib/platformSettingsNavigation'
import { settingsSectionRoute } from '@/lib/settingsSearch'
import { useSettingsStore } from '@/stores/settingsStore'
import {
  fetchIntegrationHealth,
  fetchPlatformSystem,
  fetchSettingsHistory,
} from '@/services/settingsService'
import type {
  IntegrationHealth,
  PlatformSetting,
  PlatformSystemSummary,
  SettingsHistoryEntry,
} from '@/types/settings'
import { formatDateTime } from '@/utils/format'

/**
 * The Platform Settings control center.
 *
 * The hub answers four questions before an operator opens a section: is the
 * platform in a special state, are the integrations healthy, what still needs
 * configuring, and where does a setting live. Counts and warnings are derived
 * from the same catalogue, system summary and health records the detail pages
 * read, so a card cannot claim something a page would contradict.
 */

interface Warning {
  key: string
  title: string
  body: string
  to: string
  tone: 'warning' | 'danger'
}

interface PendingTask {
  key: string
  label: string
  hint: string
  to: string
}

const { t, locale } = useI18n()
const store = useSettingsStore()

const system = ref<PlatformSystemSummary | null>(null)
const systemError = ref<string | null>(null)
const loadingSystem = ref(true)

const health = ref<IntegrationHealth[]>([])
const healthError = ref<string | null>(null)
const loadingHealth = ref(true)

const recent = ref<SettingsHistoryEntry[]>([])
const loadingHistory = ref(true)

const isArabic = computed(() => locale.value === 'ar')

const icons: Record<string, LucideIcon> = {
  general: Wrench,
  branding: Sparkles,
  localization: Globe,
  email: Mail,
  firebase: Activity,
  realtime: Activity,
  storage: HardDrive,
  ai: Sparkles,
  payments: CreditCard,
  whatsapp: MessageCircle,
  google: Database,
  providers: Database,
  security: ShieldCheck,
  maintenance: Wrench,
  features: ToggleLeft,
  health: HeartPulse,
  history: History,
}

const visibleGroups = computed(() =>
  visibleSettingsGroups(store.permissions).filter((group) => group.key !== 'overview'),
)

/** Section cards are the real registry categories, with the rail's grouping. */
const sectionCards = computed(() =>
  visibleGroups.value.flatMap((group) =>
    group.items
      .filter((item) => item.category !== undefined && !item.specialist)
      .map((item) => ({ ...item, groupLabelKey: group.labelKey })),
  ),
)

const settingIndex = computed(() => {
  const map = new Map<string, PlatformSetting>()

  for (const category of store.categories) {
    for (const setting of category.settings) {
      map.set(setting.key, setting)
    }
  }

  return map
})

const overrides = computed(() =>
  [...settingIndex.value.values()].filter((setting) => setting.source === 'database').length,
)

const secretsConfigured = computed(
  () => [...settingIndex.value.values()].filter((setting) => setting.is_secret && setting.configured).length,
)

const healthCounts = computed(() => {
  const counts = { connected: 0, attention: 0, untested: 0, disabled: 0 }

  for (const integration of health.value) {
    if (integration.state === 'connected') counts.connected += 1
    else if (integration.state === 'disabled') counts.disabled += 1
    else if (integration.state === 'not_tested') counts.untested += 1
    else counts.attention += 1
  }

  return counts
})

const healthTone = computed<'success' | 'warning' | 'danger' | 'neutral'>(() => {
  if (health.value.length === 0) return 'neutral'
  if (healthCounts.value.attention > 0) return 'danger'
  if (healthCounts.value.untested > 0) return 'warning'

  return 'success'
})

const warnings = computed<Warning[]>(() => {
  const items: Warning[] = []

  if (system.value?.maintenance.enabled) {
    items.push({
      key: 'maintenance',
      title: t('platformSettings.maintenanceActive'),
      body: system.value.maintenance.message,
      to: '/platform/settings/maintenance',
      tone: 'warning',
    })
  }

  if (system.value && system.value.environment === 'production' && system.value.debug) {
    items.push({
      key: 'debug',
      title: t('platformSettings.center.debugWarningTitle'),
      body: t('platformSettings.center.debugWarningBody'),
      to: '/platform/settings/infrastructure',
      tone: 'danger',
    })
  }

  for (const integration of health.value) {
    if (integration.state === 'connected' || integration.state === 'disabled') continue
    if (integration.state === 'not_tested') continue

    items.push({
      key: `health-${integration.key}`,
      title: integration.label,
      body: integration.summary || t(`platformSettings.health.state.${integration.state}`),
      to: '/platform/settings/health',
      tone: integration.state === 'configuration_required' ? 'warning' : 'danger',
    })
  }

  return items.slice(0, 4)
})

const pendingTasks = computed<PendingTask[]>(() => {
  const tasks: PendingTask[] = []

  for (const integration of health.value) {
    if (integration.state === 'configuration_required') {
      tasks.push({
        key: `configure-${integration.key}`,
        label: t('platformSettings.center.configureIntegration', { name: integration.label }),
        hint: t('platformSettings.center.configureIntegrationHint'),
        to: '/platform/settings/health',
      })
    }

    if (integration.state === 'not_tested') {
      tasks.push({
        key: `test-${integration.key}`,
        label: t('platformSettings.center.testIntegration', { name: integration.label }),
        hint: t('platformSettings.center.testIntegrationHint'),
        to: '/platform/settings/health',
      })
    }
  }

  for (const category of store.categories) {
    if (!category.holds_secrets) continue

    const secrets = category.settings.filter((setting) => setting.is_secret)
    const configured = secrets.filter((setting) => setting.configured)

    if (secrets.length > 0 && configured.length === 0) {
      const label = isArabic.value ? category.label_ar || category.label : category.label
      tasks.push({
        key: `secrets-${category.category}`,
        label: t('platformSettings.center.missingCredentials', { section: label }),
        hint: t('platformSettings.center.missingCredentialsHint'),
        to: settingsSectionRoute(category.category),
      })
    }
  }

  return tasks.slice(0, 5)
})

const recentRows = computed(() =>
  recent.value.slice(0, 6).map((entry) => {
    const setting = entry.key ? settingIndex.value.get(entry.key) : undefined
    const label =
      setting === undefined
        ? entry.key ?? t('platformSettings.history.system')
        : isArabic.value
          ? setting.label_ar || setting.label
          : setting.label

    return {
      ...entry,
      label,
      to: entry.category
        ? `${settingsSectionRoute(entry.category)}${entry.key ? `#setting-${entry.key.split('.').slice(-1)[0]}` : ''}`
        : '/platform/settings/history',
    }
  }),
)

const quickLinks = computed(() => {
  const preferred = ['general', 'email', 'storage', 'security', 'features']

  return sectionCards.value
    .filter((item) => preferred.includes(item.key))
    .sort((left, right) => preferred.indexOf(left.key) - preferred.indexOf(right.key))
})

function categoryLabel(item: SettingsNavItem): string {
  const meta = item.category ? store.category(item.category) : null

  if (meta) {
    return isArabic.value ? meta.label_ar || meta.label : meta.label
  }

  return t(item.labelKey)
}

function stats(item: SettingsNavItem): { total: number; overrides: number; secrets: number } | null {
  const meta = item.category ? store.category(item.category) : null
  if (!meta) return null

  return {
    total: meta.settings.length,
    overrides: meta.settings.filter((setting) => setting.source === 'database').length,
    secrets: meta.settings.filter((setting) => setting.is_secret && setting.configured).length,
  }
}

function itemIcon(item: SettingsNavItem): LucideIcon {
  return icons[item.key] ?? Wrench
}

function healthStateLabel(integration: IntegrationHealth): string {
  return t(`platformSettings.health.state.${integration.state}`)
}

/** The summary endpoint also accepts a security viewer; health and history do not. */
function mayReadSystem(): boolean {
  return (
    store.permissions.view ||
    store.permissions.security_view ||
    store.permissions.security
  )
}

async function loadSystem(): Promise<void> {
  if (!mayReadSystem()) {
    loadingSystem.value = false
    system.value = null
    return
  }

  loadingSystem.value = true
  systemError.value = null

  try {
    system.value = await fetchPlatformSystem()
  } catch (caught) {
    systemError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loadingSystem.value = false
  }
}

async function loadHealth(): Promise<void> {
  if (!store.permissions.view) {
    loadingHealth.value = false
    health.value = []
    return
  }

  loadingHealth.value = true
  healthError.value = null

  try {
    health.value = await fetchIntegrationHealth()
  } catch (caught) {
    healthError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loadingHealth.value = false
  }
}

async function loadHistory(): Promise<void> {
  if (!store.permissions.view) {
    loadingHistory.value = false
    recent.value = []
    return
  }

  loadingHistory.value = true

  try {
    recent.value = await fetchSettingsHistory(6)
  } catch {
    // History is an operational extra on the hub; a role without the settings
    // read grant can still use the sections it is allowed to open.
    recent.value = []
  } finally {
    loadingHistory.value = false
  }
}

async function refresh(): Promise<void> {
  await store.load(true)
  await Promise.all([loadSystem(), loadHealth(), loadHistory()])
}

onMounted(async () => {
  await store.load()
  await Promise.all([loadSystem(), loadHealth(), loadHistory()])
})
</script>

<template>
  <div class="space-y-6">
    <!-- Hero: identity and the four numbers that describe the platform. -->
    <section class="overflow-hidden rounded-2xl border border-brand-soft-border bg-gradient-to-br from-brand-soft via-surface to-surface">
      <div class="p-6 sm:p-7">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0 max-w-2xl">
            <p class="flex items-center gap-2 text-caption font-semibold tracking-wider text-brand-ink uppercase">
              <ShieldCheck class="size-3.5" aria-hidden="true" />
              {{ t('platformSettings.center.eyebrow') }}
            </p>
            <h1 class="mt-2 text-h1 font-semibold tracking-tight text-ink">
              {{ t('platformSettings.title') }}
            </h1>
            <p class="mt-1.5 text-body text-muted">{{ t('platformSettings.subtitle') }}</p>
          </div>
          <BaseButton variant="secondary" :disabled="store.loading || loadingSystem" @click="refresh">
            <RefreshCw class="size-4" aria-hidden="true" />
            {{ t('action.refresh') }}
          </BaseButton>
        </div>

        <dl class="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div class="rounded-xl border border-line bg-surface/80 p-4">
            <dt class="text-caption font-medium tracking-wide text-muted uppercase">
              {{ t('platformSettings.hub.overrides') }}
            </dt>
            <dd class="mt-1 text-h2 font-semibold text-ink">{{ overrides }}</dd>
            <p class="mt-0.5 text-caption text-muted">{{ t('platformSettings.hub.overridesHint') }}</p>
          </div>
          <div class="rounded-xl border border-line bg-surface/80 p-4">
            <dt class="text-caption font-medium tracking-wide text-muted uppercase">
              {{ t('platformSettings.hub.secrets') }}
            </dt>
            <dd class="mt-1 text-h2 font-semibold text-ink">{{ secretsConfigured }}</dd>
            <p class="mt-0.5 text-caption text-muted">{{ t('platformSettings.hub.secretsHint') }}</p>
          </div>
          <div class="rounded-xl border border-line bg-surface/80 p-4">
            <dt class="text-caption font-medium tracking-wide text-muted uppercase">
              {{ t('platformSettings.hub.environment') }}
            </dt>
            <dd class="mt-1 truncate text-h2 font-semibold text-ink">
              {{ system?.environment ?? '—' }}
            </dd>
            <p class="mt-0.5 text-caption text-muted">
              {{ system ? `PHP ${system.php_version} · Laravel ${system.laravel_version}` : t('common.loading') }}
            </p>
          </div>
          <div class="rounded-xl border border-line bg-surface/80 p-4">
            <dt class="text-caption font-medium tracking-wide text-muted uppercase">
              {{ t('platformSettings.center.healthTitle') }}
            </dt>
            <dd class="mt-1 flex items-center gap-2 text-h2 font-semibold text-ink">
              {{ loadingHealth ? '—' : healthCounts.connected }}
              <BaseBadge :tone="healthTone" size="sm">
                {{ t('platformSettings.center.connectedCount', { count: healthCounts.connected }) }}
              </BaseBadge>
            </dd>
            <p class="mt-0.5 text-caption text-muted">
              {{ t('platformSettings.center.healthSummary', {
                attention: healthCounts.attention,
                untested: healthCounts.untested,
              }) }}
            </p>
          </div>
        </dl>
      </div>
    </section>

    <BaseAlert v-if="store.error" tone="danger" :title="t('error.title')">{{ store.error }}</BaseAlert>
    <BaseAlert v-if="systemError" tone="danger" :title="t('error.title')">{{ systemError }}</BaseAlert>
    <BaseAlert v-if="healthError" tone="danger" :title="t('platformSettings.center.healthUnavailable')">
      {{ healthError }}
    </BaseAlert>

    <!-- Warnings stay near the top: a production debug flag or an active
         maintenance window outranks any configuration task. -->
    <section v-if="warnings.length > 0" class="space-y-3" :aria-label="t('platformSettings.center.warnings')">
      <BaseAlert
        v-for="warning in warnings"
        :key="warning.key"
        :tone="warning.tone"
        :title="warning.title"
      >
        <div class="flex flex-wrap items-center gap-3">
          <span>{{ warning.body }}</span>
          <RouterLink :to="warning.to" class="font-medium underline underline-offset-2">
            {{ t('platformSettings.center.review') }}
          </RouterLink>
        </div>
      </BaseAlert>
    </section>

    <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div class="min-w-0 space-y-6">
        <!-- Section cards, grouped by the operator's job. -->
        <div v-if="store.loading && store.categories.length === 0" class="grid gap-4 md:grid-cols-2">
          <BaseCard v-for="index in 6" :key="index" class="space-y-3">
            <BaseSkeleton block height="h-5" class="w-40" />
            <BaseSkeleton block height="h-3" class="w-full" />
            <BaseSkeleton block height="h-3" class="w-2/3" />
          </BaseCard>
        </div>

        <template v-else>
          <section
            v-for="group in visibleGroups"
            :key="group.key"
            class="space-y-3"
            :aria-label="t(group.labelKey)"
          >
            <div class="flex items-center justify-between gap-3">
              <h2 class="text-caption font-semibold tracking-wider text-subtle uppercase">
                {{ t(group.labelKey) }}
              </h2>
            </div>
            <div class="grid gap-3 md:grid-cols-2">
              <RouterLink
                v-for="item in group.items"
                :key="item.key"
                :to="item.to"
                class="surface surface-hover group flex items-start gap-3 p-4 transition"
                :aria-current="isSettingsItemActive(item, $route.path) ? 'page' : undefined"
              >
                <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                  <component :is="itemIcon(item)" class="size-4" aria-hidden="true" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-semibold text-ink group-hover:text-brand-ink">
                      {{ item.category ? categoryLabel(item) : t(item.labelKey) }}
                    </span>
                    <BaseBadge v-if="item.specialist" tone="neutral" size="sm">
                      {{ t('platformSettings.center.specialist') }}
                    </BaseBadge>
                    <BaseBadge v-if="stats(item)" tone="neutral" size="sm">
                      {{ t('platformSettings.hub.settingCount', { count: stats(item)!.total }) }}
                    </BaseBadge>
                  </span>
                  <span class="mt-1 block text-small text-muted">
                    {{ item.descriptionKey ? t(item.descriptionKey) : t('platformSettings.center.specialistHint') }}
                  </span>
                  <span v-if="stats(item)" class="mt-2 flex flex-wrap gap-1.5">
                    <BaseBadge v-if="stats(item)!.overrides > 0" tone="brand" size="sm">
                      {{ t('platformSettings.hub.overrideCount', { count: stats(item)!.overrides }) }}
                    </BaseBadge>
                    <BaseBadge v-if="stats(item)!.secrets > 0" tone="success" size="sm">
                      {{ t('platformSettings.hub.secretCount', { count: stats(item)!.secrets }) }}
                    </BaseBadge>
                    <BaseBadge v-if="stats(item)!.overrides === 0" tone="neutral" size="sm">
                      {{ t('platformSettings.hub.defaultsOnly') }}
                    </BaseBadge>
                  </span>
                </span>
                <ArrowRight class="mt-1 size-4 shrink-0 text-subtle rtl:rotate-180" aria-hidden="true" />
              </RouterLink>
            </div>
          </section>
        </template>
      </div>

      <!-- Contextual column: what is healthy, what is not, what changed. -->
      <aside class="space-y-4">
        <BaseCard>
          <template #header>
            <div class="flex items-center justify-between gap-2">
              <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
                <HeartPulse class="size-4 text-brand-600" aria-hidden="true" />
                {{ t('platformSettings.center.healthTitle') }}
              </h2>
              <RouterLink to="/platform/settings/health" class="text-caption font-medium text-brand-ink hover:underline">
                {{ t('platformSettings.center.viewAll') }}
              </RouterLink>
            </div>
          </template>

          <div v-if="loadingHealth" class="space-y-2">
            <BaseSkeleton v-for="index in 3" :key="index" block height="h-4" />
          </div>
          <p v-else-if="health.length === 0" class="text-small text-muted">
            {{ t('platformSettings.health.empty') }}
          </p>
          <ul v-else class="space-y-2.5">
            <li
              v-for="integration in health.slice(0, 5)"
              :key="integration.key"
              class="flex items-start justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="truncate text-small font-medium text-ink">
                  {{ isArabic ? integration.label_ar || integration.label : integration.label }}
                </p>
                <p class="truncate text-caption text-muted">
                  {{ integration.summary || healthStateLabel(integration) }}
                </p>
              </div>
              <BaseBadge :tone="integration.tone" size="sm">{{ healthStateLabel(integration) }}</BaseBadge>
            </li>
          </ul>
        </BaseCard>

        <BaseCard>
          <template #header>
            <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
              <AlertTriangle class="size-4 text-warning" aria-hidden="true" />
              {{ t('platformSettings.center.pendingTitle') }}
            </h2>
          </template>
          <p v-if="pendingTasks.length === 0" class="flex items-start gap-2 text-small text-muted">
            <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            {{ t('platformSettings.center.pendingEmpty') }}
          </p>
          <ul v-else class="space-y-2">
            <li v-for="task in pendingTasks" :key="task.key">
              <RouterLink
                :to="task.to"
                class="block rounded-lg border border-line px-3 py-2 transition-colors hover:bg-surface-2"
              >
                <span class="block text-small font-medium text-ink">{{ task.label }}</span>
                <span class="mt-0.5 block text-caption text-muted">{{ task.hint }}</span>
              </RouterLink>
            </li>
          </ul>
        </BaseCard>

        <BaseCard>
          <template #header>
            <div class="flex items-center justify-between gap-2">
              <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
                <History class="size-4 text-brand-600" aria-hidden="true" />
                {{ t('platformSettings.center.recentTitle') }}
              </h2>
              <RouterLink to="/platform/settings/history" class="text-caption font-medium text-brand-ink hover:underline">
                {{ t('platformSettings.center.viewAll') }}
              </RouterLink>
            </div>
          </template>
          <div v-if="loadingHistory" class="space-y-2">
            <BaseSkeleton v-for="index in 3" :key="index" block height="h-4" />
          </div>
          <p v-else-if="recentRows.length === 0" class="text-small text-muted">
            {{ t('platformSettings.history.emptyTitle') }}
          </p>
          <ul v-else class="space-y-2.5">
            <li v-for="entry in recentRows" :key="entry.id">
              <RouterLink :to="entry.to" class="block rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-2">
                <span class="block truncate text-small font-medium text-ink">{{ entry.label }}</span>
                <span class="block text-caption text-muted">
                  {{ entry.actor?.name || t('platformSettings.history.system') }}
                  <span v-if="entry.created_at"> · {{ formatDateTime(entry.created_at) }}</span>
                </span>
              </RouterLink>
            </li>
          </ul>
        </BaseCard>

        <BaseCard>
          <template #header>
            <h2 class="text-sm font-semibold text-ink">{{ t('platformSettings.center.quickTitle') }}</h2>
          </template>
          <div class="flex flex-wrap gap-1.5">
            <RouterLink
              v-for="item in quickLinks"
              :key="item.key"
              :to="item.to"
              class="rounded-full border border-line px-3 py-1.5 text-caption font-medium text-muted transition-colors hover:border-brand-soft-border hover:bg-brand-soft hover:text-brand-ink"
            >
              {{ t(item.labelKey) }}
            </RouterLink>
          </div>
        </BaseCard>
      </aside>
    </div>
  </div>
</template>
