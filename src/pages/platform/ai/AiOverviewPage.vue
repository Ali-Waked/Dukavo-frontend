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
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import StatCard from '@/components/ui/StatCard.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchAiAdminOverview } from '@/services/aiAdminService'
import type { AiAdminOverview, AiProvider, AiProviderCatalogEntry } from '@/types/aiAdmin'
import { formatCurrency, formatDateTime, formatNumber } from '@/utils/format'

/**
 * Platform AI overview.
 *
 * The single glance at serving posture: is AI on, which providers carry
 * traffic, how healthy they are and what the last window of use cost. Every
 * lever lives one click deeper — providers, routing, prompts, usage, activity.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const days = ref('30')
const loading = ref(true)
const loadError = ref<string | null>(null)
const overview = ref<AiAdminOverview | null>(null)

const dayOptions = computed(() => [
  { value: '7', label: t('common.last7Days') },
  { value: '30', label: t('common.last30Days') },
  { value: '90', label: t('aiAdmin.range90Days') },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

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

function selectDays(value: string): void {
  days.value = value
  void load()
}

function healthTone(provider: AiProvider): 'success' | 'warning' | 'danger' | 'neutral' {
  if (!provider.enabled) return 'neutral'
  if (!provider.health) return 'neutral'

  if (provider.health.state === 'healthy') return 'success'
  if (provider.health.state === 'degraded') return 'warning'

  return 'danger'
}

function healthLabel(provider: AiProvider): string {
  if (!provider.enabled) return t('aiAdmin.provider.disabled')
  if (!provider.health) return t('aiAdmin.health.unknown')

  if (provider.health.state === 'healthy') return t('aiAdmin.health.healthy')
  if (provider.health.state === 'degraded') return t('aiAdmin.health.degraded')

  return t('aiAdmin.health.open')
}

function sourceLabel(provider: AiProvider): string {
  const source = provider.configuration.source

  if (source === 'platform') return t('aiAdmin.source.platform')
  if (source === 'tenant') return t('aiAdmin.source.tenant')
  if (source === 'environment') return t('aiAdmin.source.environment')

  return t('aiAdmin.source.none')
}

function sourceTone(provider: AiProvider): 'info' | 'accent' | 'neutral' {
  const source = provider.configuration.source

  if (source === 'platform') return 'info'
  if (source === 'tenant') return 'accent'

  return 'neutral'
}

function catalogNote(entry: AiProviderCatalogEntry): string {
  return t('aiAdmin.overview.catalogNote', { variable: entry.environment_key })
}

onMounted(load)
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
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <BaseSkeleton v-for="index in 8" :key="index" block height="h-24" />
    </div>

    <template v-else-if="overview">
      <BaseAlert v-if="!overview.ai_enabled" tone="warning" class="mb-4">
        {{ t('aiAdmin.overview.aiOff') }}
      </BaseAlert>

      <BaseAlert tone="info" class="mb-4">
        {{
          overview.byok.enabled
            ? t('aiAdmin.overview.byokOn')
            : t('aiAdmin.overview.byokOff')
        }}
      </BaseAlert>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

      <section class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('aiAdmin.overview.providersHeading') }}</h2>
        <p class="mt-1 text-body text-muted">{{ t('aiAdmin.overview.providersHint') }}</p>

        <BaseEmptyState
          v-if="overview.providers.length === 0"
          :icon="Bot"
          :title="t('aiAdmin.overview.noProvidersTitle')"
          :description="t('aiAdmin.overview.noProvidersBody')"
          class="surface mt-4"
        >
          <template #action>
            <BaseButton :to="'/platform/ai/providers'" :icon="Bot">
              {{ t('aiAdmin.overview.goRegister') }}
            </BaseButton>
          </template>
        </BaseEmptyState>

        <ul v-else class="mt-4 grid gap-3 lg:grid-cols-2">
          <li v-for="provider in overview.providers" :key="provider.id" class="surface p-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
                  {{ provider.name }}
                  <BaseBadge :tone="provider.enabled ? 'success' : 'neutral'" dot>
                    {{ provider.enabled ? t('aiAdmin.provider.enabled') : t('aiAdmin.provider.disabled') }}
                  </BaseBadge>
                  <BaseBadge :tone="healthTone(provider)">{{ healthLabel(provider) }}</BaseBadge>
                  <BaseBadge :tone="sourceTone(provider)">{{ sourceLabel(provider) }}</BaseBadge>
                </p>
                <p class="mt-1 text-caption text-muted">
                  <span class="font-mono" dir="ltr">{{ provider.key }}</span>
                  <template v-if="provider.configuration.model">
                    · <span class="font-mono" dir="ltr">{{ provider.configuration.model }}</span>
                  </template>
                  · {{ t('aiAdmin.provider.priority', { priority: provider.priority }) }}
                </p>
              </div>

              <div class="text-end text-caption text-muted">
                <p>{{ t('aiAdmin.provider.modelsCount', { count: provider.models_count ?? 0 }) }}</p>
                <p>{{ t('aiAdmin.provider.routesCount', { count: provider.routes_count ?? 0 }) }}</p>
                <p>{{ t('aiAdmin.provider.credentialsCount', { count: provider.credentials_count ?? 0 }) }}</p>
              </div>
            </div>

            <dl v-if="provider.platform_credential" class="mt-4 grid gap-2 text-caption sm:grid-cols-2">
              <div>
                <dt class="text-muted">{{ t('aiAdmin.credential.maskedKey') }}</dt>
                <dd class="font-mono text-ink" dir="ltr">{{ provider.platform_credential.masked_key }}</dd>
              </div>
              <div>
                <dt class="text-muted">{{ t('aiAdmin.credential.lastChecked') }}</dt>
                <dd>
                  <template v-if="provider.platform_credential.last_checked_at">
                    {{ formatDateTime(provider.platform_credential.last_checked_at) }}
                    <template v-if="provider.platform_credential.last_check_status">
                      · {{ provider.platform_credential.last_check_status }}
                    </template>
                  </template>
                  <template v-else>{{ t('aiAdmin.credential.neverChecked') }}</template>
                </dd>
              </div>
            </dl>

            <p v-if="provider.notes" class="mt-3 max-w-2xl text-caption text-muted">{{ provider.notes }}</p>
          </li>
        </ul>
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
    </template>

    <div v-else class="surface mt-4">
      <BaseEmptyState :icon="Sparkles" :title="t('aiAdmin.overview.noDataTitle')" :description="t('aiAdmin.overview.noDataBody')">
        <template #action>
          <BaseButton variant="ghost" :icon="RefreshCw" @click="load">{{ t('shop.common.retry') }}</BaseButton>
        </template>
      </BaseEmptyState>
    </div>

    <BaseAlert v-if="overview && !loading" tone="info" class="mt-6">
      {{ t('aiAdmin.usage.estimatesNote') }}
    </BaseAlert>
  </div>
</template>
