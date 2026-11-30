<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AlertTriangle, ArrowRight, HeartPulse, Link, RefreshCw, Search, ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { fetchPlatformConnect } from '@/services/connectService'
import { availabilityTone, localized } from '@/utils/connect'
import { formatDateTime } from '@/utils/format'
import { statusTone } from '@/utils/status'
import type {
  PlatformConnectConnectionRow,
  PlatformConnectOverview,
  PlatformConnectProvider,
} from '@/types/connect'

/**
 * Connect in the platform console.
 *
 * The operator sees the declared catalogue joined to cross-tenant counts, and
 * owns the editorial side of each guided setup. Tenant credentials and account
 * identifiers never appear here — only aggregate counts and the same
 * non-secret status a merchant sees.
 */
const { t, locale, tDynamic } = useI18n()

const loading = ref(true)
const loadError = ref<string | null>(null)
const overview = ref<PlatformConnectOverview | null>(null)
const search = ref('')

const arabic = computed(() => locale.value === 'ar')

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    overview.value = await fetchPlatformConnect()
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

const providers = computed<PlatformConnectProvider[]>(() => overview.value?.providers ?? [])

const filteredProviders = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (term === '') return providers.value

  return providers.value.filter((provider) =>
    [
      provider.name,
      provider.name_ar,
      provider.key,
      provider.category_label,
      provider.category_label_ar,
    ]
      .join(' ')
      .toLowerCase()
      .includes(term),
  )
})

const connections = computed<PlatformConnectConnectionRow[]>(() => overview.value?.connections ?? [])

const totals = computed(() => ({
  providers: providers.value.length,
  connections: providers.value.reduce((sum, provider) => sum + provider.connection_count, 0),
  connected: providers.value.reduce((sum, provider) => sum + provider.connected_count, 0),
  failing: providers.value.reduce((sum, provider) => sum + provider.failing_connections, 0),
}))

function healthTone(health: string): BadgeTone {
  switch (health) {
    case 'connected':
      return 'success'
    case 'unavailable':
      return 'danger'
    case 'configuration_required':
    case 'invalid_credentials':
    case 'disconnected':
      return 'warning'
    case 'rate_limited':
      return 'info'
    default:
      return 'neutral'
  }
}

function providerLabel(provider: PlatformConnectProvider): string {
  return localized(provider.name, provider.name_ar, arabic.value)
}

function categoryLabel(provider: PlatformConnectProvider): string {
  return localized(provider.category_label, provider.category_label_ar, arabic.value)
}

function availabilityLabel(provider: PlatformConnectProvider): string {
  return localized(provider.availability_label, provider.availability_label_ar, arabic.value)
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('connect.platform.title')" :description="t('connect.platform.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="HeartPulse" :to="{ name: 'platform.integrations' }">
          {{ t('connect.platform.healthConsole') }}
        </BaseButton>
        <BaseButton
          variant="secondary"
          :icon="ShieldCheck"
          :to="{ name: 'platform.connect.launch-policy' }"
        >
          {{ t('nav.platformConnectLaunchPolicy') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-24" />
      <BaseSkeleton block height="h-64" />
    </div>

    <template v-else-if="overview">
      <div class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard :label="t('connect.platform.providers')" :value="String(totals.providers)" :icon="Link" />
        <StatCard
          :label="t('connect.platform.connections')"
          :value="String(totals.connections)"
          :icon="Link"
        />
        <StatCard
          :label="t('connect.platform.connected')"
          :value="String(totals.connected)"
          :icon="HeartPulse"
        />
        <StatCard
          :label="t('connect.platform.failing')"
          :value="String(totals.failing)"
          :icon="AlertTriangle"
        />
      </div>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 class="text-h3 font-semibold text-ink">{{ t('connect.platform.catalogue') }}</h2>
        <div class="w-full sm:max-w-xs">
          <BaseInput
            v-model="search"
            type="search"
            :placeholder="t('connect.platform.searchProviders')"
            :aria-label="t('connect.platform.searchProviders')"
          >
            <template #prefix>
              <Search class="size-4" aria-hidden="true" />
            </template>
          </BaseInput>
        </div>
      </div>

      <BaseEmptyState
        v-if="filteredProviders.length === 0"
        :icon="Link"
        :title="t('connect.platform.noProviders')"
        :description="t('connect.platform.noProvidersBody')"
      />

      <div v-else class="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
        <table class="w-full min-w-[62rem] text-sm">
          <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
            <tr>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.provider') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.category') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.availability') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.platformConfigured') }}</th>
              <th class="px-4 py-3 text-end font-semibold">{{ t('connect.platform.connections') }}</th>
              <th class="px-4 py-3 text-end font-semibold">{{ t('connect.platform.failing') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.guide') }}</th>
              <th class="px-4 py-3 text-end font-semibold">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr v-for="provider in filteredProviders" :key="provider.key" class="align-top">
              <td class="px-4 py-3">
                <p class="font-medium text-ink">{{ providerLabel(provider) }}</p>
                <p class="mt-0.5 font-mono text-caption text-subtle">{{ provider.key }}</p>
                <p class="mt-0.5 text-caption text-muted">{{ provider.summary }}</p>
              </td>
              <td class="px-4 py-3 text-muted">{{ categoryLabel(provider) }}</td>
              <td class="px-4 py-3">
                <BaseBadge :tone="availabilityTone(provider.availability)" size="sm" dot>
                  {{ availabilityLabel(provider) }}
                </BaseBadge>
              </td>
              <td class="px-4 py-3">
                <BaseBadge :tone="provider.platform_configured ? 'success' : 'warning'" size="sm">
                  {{ provider.platform_configured ? t('connect.platform.configured') : t('connect.platform.notConfigured') }}
                </BaseBadge>
              </td>
              <td class="px-4 py-3 text-end tabular-nums text-muted">
                {{ provider.connection_count }}
                <span class="text-caption text-subtle">/ {{ provider.connected_count }}</span>
              </td>
              <td class="px-4 py-3 text-end tabular-nums">
                <span :class="provider.failing_connections > 0 ? 'font-semibold text-danger' : 'text-muted'">
                  {{ provider.failing_connections }}
                </span>
              </td>
              <td class="px-4 py-3">
                <BaseBadge :tone="provider.guide_available ? 'success' : 'neutral'" size="sm">
                  {{ provider.guide_available ? t('connect.platform.published') : t('connect.platform.notPublished') }}
                </BaseBadge>
                <p class="mt-1 text-caption text-subtle">
                  {{ t('connect.platform.stepCount', { count: provider.step_count }) }}
                </p>
              </td>
              <td class="px-4 py-3 text-end">
                <BaseButton
                  variant="secondary"
                  size="sm"
                  :icon="ArrowRight"
                  :to="{ name: 'platform.connect.detail', params: { provider: provider.key } }"
                >
                  {{ t('connect.platform.manage') }}
                </BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="mt-8 text-h3 font-semibold text-ink">{{ t('connect.platform.connectionsTitle') }}</h2>
      <p class="mt-1 text-sm text-muted">{{ t('connect.platform.connectionsBody') }}</p>

      <BaseEmptyState
        v-if="connections.length === 0"
        :icon="Link"
        :title="t('connect.platform.noConnections')"
        :description="t('connect.platform.noConnectionsBody')"
      />

      <div v-else class="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
        <table class="w-full min-w-[56rem] text-sm">
          <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
            <tr>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.provider') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.tenant') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.store') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.account') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('common.status') }}</th>
              <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.lastChecked') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr v-for="(row, index) in connections" :key="`${row.provider_key}-${index}`" class="align-top">
              <td class="px-4 py-3">
                <p class="font-mono text-caption text-ink">{{ row.provider_key }}</p>
                <p class="text-caption text-subtle">{{ row.source }}</p>
              </td>
              <td class="px-4 py-3 text-muted">{{ row.tenant ?? '—' }}</td>
              <td class="px-4 py-3 text-muted">{{ row.store ?? '—' }}</td>
              <td class="px-4 py-3 text-muted">{{ row.account_label ?? '—' }}</td>
              <td class="px-4 py-3">
                <div class="flex flex-wrap gap-1.5">
                  <BaseBadge :tone="statusTone(row.status)" size="sm">
                    {{ tDynamic('connect.connectionStatus', row.status) }}
                  </BaseBadge>
                  <BaseBadge :tone="healthTone(row.health)" size="sm">
                    {{ tDynamic('connect.healthState', row.health) }}
                  </BaseBadge>
                </div>
                <p v-if="row.error_message" class="mt-1 text-caption text-danger">
                  {{ row.error_message }}
                </p>
              </td>
              <td class="px-4 py-3 text-caption text-muted">
                {{ row.last_checked_at ? formatDateTime(row.last_checked_at) : t('connect.neverChecked') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
