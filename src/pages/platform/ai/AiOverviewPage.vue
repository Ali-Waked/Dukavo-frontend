<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Activity,
  Bot,
  CircleDollarSign,
  KeyRound,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import StatCard from '@/components/ui/StatCard.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchAiActivityLogs, fetchAiAdminOverview } from '@/services/aiAdminService'
import { updateAiAdminSettings } from '@/services/aiStatusService'
import type {
  AiActivityLog,
  AiAdminOverview,
  AiProvider,
  AiProviderCatalogEntry,
  AiProviderState,
  AiProviderStatus,
  AiRuntimeState,
} from '@/types/aiAdmin'
import { formatCurrency, formatDateTime, formatNumber } from '@/utils/format'

/**
 * Platform AI overview and Control Center.
 *
 * The page answers one question first — can AI serve right now? — and only
 * then shows usage. The status is richer than on/off: a switched-on platform
 * with no provider is "not configured", a configured provider that has never
 * been exercised is "unverified", and a failing primary is "degraded". The
 * master switch writes to platform configuration and applies immediately.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_admin.manage'))

const days = ref('30')
const loading = ref(true)
const loadError = ref<string | null>(null)
const overview = ref<AiAdminOverview | null>(null)

const togglingMaster = ref(false)
const confirmDisableOpen = ref(false)

const activity = ref<AiActivityLog[]>([])
const activityLoading = ref(false)
const activityError = ref<string | null>(null)
const activityProvider = ref('')

type ActivityPageMeta = {
  current_page: number
  last_page: number
  from: number | null
  to: number | null
  total: number
}

const activityMeta = ref<ActivityPageMeta>({ current_page: 1, last_page: 1, from: null, to: null, total: 0 })

const dayOptions = computed(() => [
  { value: '7', label: t('common.last7Days') },
  { value: '30', label: t('common.last30Days') },
  { value: '90', label: t('aiAdmin.range90Days') },
])

const status = computed(() => overview.value?.status ?? null)

const providerOptions = computed(() => [
  { value: '', label: t('aiAdmin.overview.activityAllProviders') },
  ...(status.value?.providers ?? []).map((provider) => ({
    value: provider.key,
    label: provider.name,
  })),
])

const defaultProviderName = computed(() => status.value?.default_provider?.name ?? t('aiAdmin.control.none'))

const runtimeAlert = computed<{ tone: 'warning' | 'danger' | 'info'; title: string; body: string } | null>(() => {
  const state = status.value?.state

  if (!state || state === 'operational') return null

  return {
    tone: state === 'disabled' || state === 'not_configured' ? 'warning' : state === 'degraded' ? 'danger' : 'info',
    title: t(`aiAdmin.runtime.alert.${state}.title`),
    body: t(`aiAdmin.runtime.alert.${state}.body`),
  }
})

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/* ------------------------------------------------------------------ loading */

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    overview.value = await fetchAiAdminOverview(Number(days.value))
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function loadActivity(page = 1): Promise<void> {
  activityLoading.value = true
  activityError.value = null

  try {
    const result = await fetchAiActivityLogs(
      { provider: activityProvider.value.trim() || undefined },
      page,
    )

    activity.value = result.data
    activityMeta.value = result.meta
  } catch (caught) {
    activityError.value = errorMessage(caught)
  } finally {
    activityLoading.value = false
  }
}

function selectDays(value: string): void {
  days.value = value
  void load()
}

function reload(): void {
  void load()
  void loadActivity(activityMeta.value.current_page)
}

function filterActivity(): void {
  void loadActivity(1)
}

/* ------------------------------------------------------------ master switch */

function requestMasterToggle(next: boolean): void {
  if (!canManage.value || togglingMaster.value) return

  if (!next) {
    // Turning the whole platform off is the one change that deserves an
    // explicit confirmation: it stops every workspace immediately.
    confirmDisableOpen.value = true
    return
  }

  void applyMasterSwitch(true)
}

async function applyMasterSwitch(enabled: boolean): Promise<void> {
  if (!canManage.value || togglingMaster.value) return

  togglingMaster.value = true

  try {
    const settings = await updateAiAdminSettings({ enabled })

    if (overview.value) {
      overview.value.ai_enabled = settings.enabled
      overview.value.status = settings.status
    }

    toast.success(
      enabled ? t('aiAdmin.control.enabledToast') : t('aiAdmin.control.disabledToast'),
    )

    // A switch change can alter every provider's servability, so the activity
    // window and provider table are refreshed rather than left stale.
    confirmDisableOpen.value = false
    await load()
    await loadActivity(activityMeta.value.current_page)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    togglingMaster.value = false
  }
}

/* ------------------------------------------------------------------- labels */

function runtimeTone(state: AiRuntimeState | undefined): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  if (state === 'operational') return 'success'
  if (state === 'disabled' || state === 'not_configured') return 'warning'
  if (state === 'degraded') return 'danger'
  if (state === 'unverified') return 'info'

  return 'neutral'
}

function runtimeLabel(state: AiRuntimeState | undefined): string {
  return state ? t(`aiAdmin.runtime.state.${state}`) : t('aiAdmin.health.unknown')
}

function providerTone(state: AiProviderState): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  if (state === 'active') return 'success'
  if (state === 'not_verified') return 'info'
  if (state === 'rate_limited' || state === 'temporarily_unavailable') return 'warning'
  if (state === 'connection_failed' || state === 'configuration_error') return 'danger'

  return 'neutral'
}

function providerLabel(state: AiProviderState): string {
  return t(`aiAdmin.providerState.${state}`)
}

function sourceLabel(provider: AiProvider | AiProviderStatus): string {
  const source = 'credential_source' in provider ? provider.credential_source : provider.configuration.source

  if (source === 'platform') return t('aiAdmin.source.platform')
  if (source === 'tenant') return t('aiAdmin.source.tenant')
  if (source === 'environment') return t('aiAdmin.source.environment')

  return t('aiAdmin.source.none')
}

function credentialFor(providerId: number): AiProvider | undefined {
  return overview.value?.providers.find((provider) => provider.id === providerId)
}

function catalogNote(entry: AiProviderCatalogEntry): string {
  return t('aiAdmin.overview.catalogNote', { variable: entry.environment_key })
}

onMounted(() => {
  void load()
  void loadActivity(1)
})
</script>

<template>
  <div>
    <PageHeader :title="t('aiAdmin.overview.title')" :description="t('aiAdmin.overview.subtitle')">
      <template #actions>
        <BaseSelect
          :model-value="days"
          :options="dayOptions"
          :aria-label="t('aiAdmin.rangeLabel')"
          class="w-40"
          @update:model-value="selectDays"
        />
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="reload">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="space-y-4">
      <BaseSkeleton block height="h-32" />
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <BaseSkeleton v-for="index in 8" :key="index" block height="h-24" />
      </div>
    </div>

    <template v-else-if="overview && status">
      <!-- The master switch and the honest serving posture. -->
      <section class="surface p-5">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2">
              <BaseBadge :tone="runtimeTone(status.state)" dot>
                {{ runtimeLabel(status.state) }}
              </BaseBadge>
              <span class="text-caption text-muted">
                {{ t('aiAdmin.control.capacity', {
                  operational: status.counts.operational,
                  failed: status.counts.failed,
                  unverified: status.counts.unverified,
                }) }}
              </span>
            </p>
            <h2 class="mt-2 text-h3 font-semibold text-ink">{{ t('aiAdmin.control.masterSwitch') }}</h2>
            <p class="mt-1 max-w-2xl text-body text-muted">
              {{ t(`aiAdmin.runtime.description.${status.state}`) }}
            </p>
            <p v-if="!canManage" class="mt-2 text-caption text-muted">
              {{ t('aiAdmin.control.canManageHint') }}
            </p>
          </div>

          <div class="flex flex-col items-end gap-1">
            <BaseSwitch
              :model-value="status.ai_enabled"
              :disabled="!canManage || togglingMaster"
              :aria-label="t('aiAdmin.control.masterSwitch')"
              @update:model-value="requestMasterToggle"
            />
            <span class="text-caption text-muted">
              {{ status.ai_enabled ? t('aiAdmin.control.on') : t('aiAdmin.control.off') }}
            </span>
          </div>
        </div>

        <dl class="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <dt class="text-caption text-muted">{{ t('aiAdmin.control.defaultProvider') }}</dt>
            <dd class="mt-1 text-sm font-medium text-ink">{{ defaultProviderName }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('aiAdmin.control.lastSuccess') }}</dt>
            <dd class="mt-1 text-sm text-ink">
              {{ status.last_success_at ? formatDateTime(status.last_success_at) : t('aiAdmin.control.never') }}
            </dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('aiAdmin.control.lastCheck') }}</dt>
            <dd class="mt-1 text-sm text-ink">
              {{ status.last_checked_at ? formatDateTime(status.last_checked_at) : t('aiAdmin.control.never') }}
            </dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('aiAdmin.control.lastFailure') }}</dt>
            <dd class="mt-1 text-sm text-ink">
              <template v-if="status.last_failure">
                {{ status.last_failure.provider }}
                <span v-if="status.last_failure.at" class="text-caption text-muted">
                  · {{ formatDateTime(status.last_failure.at) }}
                </span>
              </template>
              <template v-else>{{ t('aiAdmin.control.none') }}</template>
            </dd>
          </div>
        </dl>
      </section>

      <BaseAlert v-if="runtimeAlert" :tone="runtimeAlert.tone" class="mt-4" :title="runtimeAlert.title">
        {{ runtimeAlert.body }}
      </BaseAlert>

      <BaseAlert tone="info" class="mt-4">
        {{
          overview.byok.enabled
            ? t('aiAdmin.overview.byokOn')
            : t('aiAdmin.overview.byokOff')
        }}
      </BaseAlert>

      <div class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          :label="t('aiAdmin.stat.requests')"
          :value="formatNumber(overview.totals.requests)"
          :icon="Activity"
          :hint="t('aiAdmin.stat.windowDays', { days: Number(days) })"
        />
        <StatCard
          :label="t('aiAdmin.stat.failures')"
          :value="formatNumber(overview.totals.failures)"
          :icon="ShieldCheck"
          :hint="t('aiAdmin.stat.windowDays', { days: Number(days) })"
        />
        <StatCard
          :label="t('aiAdmin.stat.tokens')"
          :value="formatNumber(overview.totals.tokens)"
          :icon="Layers"
          :hint="t('aiAdmin.stat.windowDays', { days: Number(days) })"
        />
        <StatCard
          :label="t('aiAdmin.stat.estimatedCost')"
          :value="formatCurrency(overview.totals.estimated_cost_usd, 'USD')"
          :icon="CircleDollarSign"
          :hint="t('aiAdmin.stat.costsAreEstimates')"
        />
      </div>

      <div class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          :label="t('aiAdmin.stat.providers')"
          :value="t('aiAdmin.overview.providersCount', {
            enabled: overview.counts.providers_enabled,
            total: overview.counts.providers,
          })"
          :icon="Bot"
          :hint="t('aiAdmin.control.capacity', {
            operational: status.counts.operational,
            failed: status.counts.failed,
            unverified: status.counts.unverified,
          })"
        />
        <StatCard :label="t('aiAdmin.stat.tasks')" :value="formatNumber(overview.counts.tasks)" :icon="Sparkles" />
        <StatCard :label="t('aiAdmin.stat.credentials')" :value="formatNumber(overview.counts.credentials)" :icon="KeyRound" />
        <StatCard
          :label="t('aiAdmin.stat.uniqueTenants')"
          :value="formatNumber(overview.totals.unique_tenants)"
          :icon="Activity"
          :hint="t('aiAdmin.stat.windowDays', { days: Number(days) })"
        />
      </div>

      <!-- Provider states, computed by the backend from real evidence. -->
      <section class="mt-8">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.providerStatus.heading') }}</h2>
            <p class="mt-1 text-body text-muted">{{ t('aiAdmin.providerStatus.hint') }}</p>
          </div>
          <BaseButton :to="'/platform/ai/providers'" :icon="Bot" variant="ghost">
            {{ t('aiAdmin.overview.goRegister') }}
          </BaseButton>
        </div>

        <div v-if="status.providers.length === 0" class="surface mt-4">
          <BaseEmptyState
            :icon="Bot"
            :title="t('aiAdmin.overview.noProvidersTitle')"
            :description="t('aiAdmin.overview.noProvidersBody')"
          />
        </div>

        <div v-else class="mt-4 overflow-hidden rounded-lg border border-line">
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-surface-2 text-start text-caption text-muted">
                <tr>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.providerStatus.provider') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('common.status') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.providerStatus.credential') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.providerStatus.model') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.providerStatus.lastChecked') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.providerStatus.lastSuccess') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.providerStatus.lastFailure') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr v-for="provider in status.providers" :key="provider.id" class="bg-surface hover:bg-surface-2">
                  <td class="px-4 py-3">
                    <p class="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                      {{ provider.name }}
                      <BaseBadge v-if="status.default_provider?.id === provider.id" tone="brand" size="sm">
                        {{ t('aiAdmin.providerStatus.default') }}
                      </BaseBadge>
                    </p>
                    <p class="font-mono text-caption text-muted" dir="ltr">
                      {{ provider.key }} · {{ t('aiAdmin.provider.priority', { priority: provider.priority }) }}
                    </p>
                  </td>
                  <td class="px-4 py-3">
                    <BaseBadge :tone="providerTone(provider.state)" dot>
                      {{ providerLabel(provider.state) }}
                    </BaseBadge>
                  </td>
                  <td class="px-4 py-3">
                    <p class="text-caption text-ink">{{ sourceLabel(provider) }}</p>
                    <p
                      v-if="credentialFor(provider.id)?.platform_credential"
                      class="font-mono text-caption text-muted"
                      dir="ltr"
                    >
                      {{ credentialFor(provider.id)?.platform_credential?.masked_key }}
                    </p>
                  </td>
                  <td class="px-4 py-3 font-mono text-caption text-muted" dir="ltr">
                    {{ provider.model ?? '—' }}
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                    {{ provider.last_checked_at ? formatDateTime(provider.last_checked_at) : t('aiAdmin.control.never') }}
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                    {{ provider.last_success_at ? formatDateTime(provider.last_success_at) : t('aiAdmin.control.never') }}
                  </td>
                  <td class="px-4 py-3 text-caption text-muted">
                    <template v-if="provider.last_error_code">
                      <span class="text-danger-ink">{{ provider.last_error_code }}</span>
                      <span v-if="provider.last_error_at" class="block">
                        {{ formatDateTime(provider.last_error_at) }}
                      </span>
                    </template>
                    <template v-else>—</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Real attempt-level telemetry, filterable by provider. -->
      <section class="mt-8">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.overview.activityHeading') }}</h2>
            <p class="mt-1 text-body text-muted">{{ t('aiAdmin.overview.activityHint') }}</p>
          </div>
          <div class="flex flex-wrap items-end gap-2">
            <BaseSelect
              v-model="activityProvider"
              :options="providerOptions"
              :aria-label="t('aiAdmin.overview.activityProvider')"
              class="w-48"
              @update:model-value="filterActivity"
            />
            <BaseButton :to="'/platform/ai/activity'" variant="ghost">
              {{ t('aiAdmin.overview.viewAllActivity') }}
            </BaseButton>
          </div>
        </div>

        <BaseAlert v-if="activityError" tone="danger" class="mt-4" dismissible @dismiss="activityError = null">
          {{ activityError }}
        </BaseAlert>

        <div v-if="activityLoading" class="mt-4 space-y-3">
          <BaseSkeleton block height="h-12" />
          <BaseSkeleton block height="h-12" />
          <BaseSkeleton block height="h-12" />
        </div>

        <div v-else-if="activity.length === 0" class="surface mt-4">
          <BaseEmptyState
            :icon="Activity"
            :title="t('aiAdmin.overview.activityEmptyTitle')"
            :description="t('aiAdmin.overview.activityEmptyBody')"
          />
        </div>

        <div v-else class="mt-4 overflow-hidden rounded-lg border border-line">
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-surface-2 text-start text-caption text-muted">
                <tr>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.when') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.providerColumn') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('common.status') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.duration') }}</th>
                  <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.tokens') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr v-for="log in activity" :key="log.id" class="bg-surface hover:bg-surface-2">
                  <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                    {{ formatDateTime(log.created_at) }}
                  </td>
                  <td class="px-4 py-3">
                    <p class="text-caption text-ink">{{ log.provider ?? '—' }}</p>
                    <p v-if="log.model" class="font-mono text-caption text-muted" dir="ltr">{{ log.model }}</p>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <BaseBadge :tone="log.status === 'succeeded' ? 'success' : 'danger'" dot>
                        {{ log.status === 'succeeded' ? t('aiAdmin.activity.statusSucceeded') : t('aiAdmin.activity.statusFailed') }}
                      </BaseBadge>
                      <BaseBadge v-if="log.error_category" tone="warning">
                        {{ t(`aiAdmin.errorCategory.${log.error_category}`) }}
                      </BaseBadge>
                    </div>
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                    {{ formatNumber(log.duration_ms) }} ms
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                    {{ formatNumber((log.input_tokens ?? 0) + (log.output_tokens ?? 0)) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <BasePagination :meta="activityMeta" :disabled="activityLoading" @change="loadActivity" />
        </div>
      </section>

      <section v-if="overview.unregistered_catalog.length > 0" class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.overview.unregisteredHeading') }}</h2>
        <p class="mt-1 text-body text-muted">{{ t('aiAdmin.overview.unregisteredHint') }}</p>

        <ul class="mt-4 flex flex-wrap gap-2">
          <li
            v-for="entry in overview.unregistered_catalog"
            :key="entry.key"
            class="rounded-full border border-line bg-surface-2 px-3 py-1 text-caption text-muted"
            :title="catalogNote(entry)"
          >
            {{ entry.name }} · <span class="font-mono" dir="ltr">{{ entry.environment_key }}</span>
          </li>
        </ul>

        <p class="mt-3 text-caption text-muted">{{ t('aiAdmin.overview.unregisteredNote') }}</p>
      </section>

      <BaseAlert v-if="overview" tone="info" class="mt-6">
        {{ t('aiAdmin.usage.estimatesNote') }}
      </BaseAlert>
    </template>

    <div v-else class="surface mt-4">
      <BaseEmptyState :icon="Sparkles" :title="t('aiAdmin.overview.noDataTitle')" :description="t('aiAdmin.overview.noDataBody')">
        <template #action>
          <BaseButton variant="ghost" :icon="RefreshCw" @click="reload">{{ t('shop.common.retry') }}</BaseButton>
        </template>
      </BaseEmptyState>
    </div>

    <BaseModal
      :open="confirmDisableOpen"
      :title="t('aiAdmin.control.disableTitle')"
      :description="t('aiAdmin.control.disableBody')"
      size="sm"
      persistent
      @close="confirmDisableOpen = false"
    >
      <div class="mt-5 flex flex-wrap justify-end gap-2">
        <BaseButton variant="ghost" :disabled="togglingMaster" @click="confirmDisableOpen = false">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="togglingMaster" @click="applyMasterSwitch(false)">
          {{ t('aiAdmin.control.confirmDisable') }}
        </BaseButton>
      </div>
    </BaseModal>
  </div>
</template>
