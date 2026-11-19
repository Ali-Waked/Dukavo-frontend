<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Activity, HeartPulse, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import {
  infrastructureTone,
  visibleHistoryMetadata,
} from '@/lib/platformInfrastructure'
import { fetchInfrastructureHealth } from '@/services/platformInfrastructureService'
import type { InfrastructureHealthResponse } from '@/types/infrastructure'
import { formatDateTime } from '@/utils/format'

/**
 * Read-only health of the integration estate.
 *
 * Opening the page performs exactly one GET. Probing is an explicit action on
 * the provider cards, never a side effect of navigation.
 */

const { t, locale } = useI18n()

const health = ref<InfrastructureHealthResponse | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

const summary = computed(() => [
  {
    key: 'email',
    label: t('infrastructure.emailProviders'),
    value: health.value
      ? t('infrastructure.connectedOf', {
          connected: health.value.summary.email.connected,
          total: health.value.summary.email.total,
        })
      : '—',
    to: '/platform/settings/infrastructure/email',
  },
  {
    key: 'storage',
    label: t('infrastructure.storageProviders'),
    value: health.value
      ? t('infrastructure.connectedOf', {
          connected: health.value.summary.storage.connected,
          total: health.value.summary.storage.total,
        })
      : '—',
    to: '/platform/settings/infrastructure/storage',
  },
])

const providerRows = computed(() => [
  ...(health.value?.email_providers ?? []).map((provider) => ({
    id: `email:${provider.id}`,
    name: provider.name,
    kind: t('infrastructure.emailProviders'),
    to: '/platform/settings/infrastructure/email',
    health: provider.health,
  })),
  ...(health.value?.storage_providers ?? []).map((provider) => ({
    id: `storage:${provider.id}`,
    name: provider.name,
    kind: t('infrastructure.storageProviders'),
    to: '/platform/settings/infrastructure/storage',
    health: provider.health,
  })),
])

function integrationLabel(label: string, labelAr?: string): string {
  return locale.value === 'ar' && labelAr ? labelAr : label
}

function metadataPairs(metadata: Record<string, unknown> | null): Array<[string, string]> {
  return visibleHistoryMetadata(metadata)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    health.value = await fetchInfrastructureHealth()
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pageTitle.infrastructure.health')" :description="t('infrastructure.health.description')">
      <template #actions>
        <BaseButton variant="ghost" :disabled="loading" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert tone="info" :title="t('infrastructure.health.readTitle')">
      {{ t('infrastructure.health.readBody') }}
    </BaseAlert>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="index in 2" :key="index" class="space-y-3">
        <BaseSkeleton block height="h-4" class="w-32" />
        <BaseSkeleton block height="h-8" class="w-24" />
      </BaseCard>
    </div>

    <template v-else-if="health">
      <div class="grid gap-4 md:grid-cols-2">
        <RouterLink v-for="item in summary" :key="item.key" :to="item.to" class="surface block p-5 hover:bg-surface-2">
          <p class="text-sm font-medium text-muted">{{ item.label }}</p>
          <p class="mt-2 text-h2 font-semibold text-ink">{{ item.value }}</p>
          <p class="mt-1 text-caption text-brand-ink">{{ t('infrastructure.health.viewProviders') }} →</p>
        </RouterLink>
      </div>

      <BaseCard flush>
        <template #header>
          <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
            <HeartPulse class="size-4 text-muted" aria-hidden="true" />
            {{ t('infrastructure.health.providerTitle') }}
          </h2>
        </template>

        <ul v-if="providerRows.length > 0" class="divide-y divide-line">
          <li
            v-for="row in providerRows"
            :key="row.id"
            class="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <div class="min-w-0">
              <RouterLink :to="row.to" class="text-sm font-medium text-ink hover:text-brand-ink hover:underline">
                {{ row.name }}
              </RouterLink>
              <p class="mt-0.5 text-caption text-subtle">{{ row.kind }}</p>
              <p v-if="row.health.summary" class="mt-1 text-small text-muted">{{ row.health.summary }}</p>
              <p class="mt-1 text-caption text-subtle">
                <template v-if="row.health.last_success_at">
                  {{ t('infrastructure.lastSuccess', { when: formatDateTime(row.health.last_success_at) }) }}
                </template>
                <template v-else>{{ t('infrastructure.neverChecked') }}</template>
                <span v-if="row.health.failure_count">
                  · {{ t('infrastructure.failures', { count: row.health.failure_count }) }}
                </span>
              </p>
            </div>
            <BaseBadge :tone="infrastructureTone(row.health.tone)" size="sm" dot>
              {{ row.health.label || row.health.state }}
            </BaseBadge>
          </li>
        </ul>
        <BaseEmptyState
          v-else
          compact
          :title="t('infrastructure.health.emptyProvidersTitle')"
          :description="t('infrastructure.health.emptyProvidersBody')"
          :icon="Activity"
        />
      </BaseCard>

      <BaseCard flush>
        <template #header>
          <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
            <Activity class="size-4 text-muted" aria-hidden="true" />
            {{ t('infrastructure.health.integrationsTitle') }}
          </h2>
        </template>

        <ul v-if="health.integrations.length > 0" class="divide-y divide-line">
          <li
            v-for="integration in health.integrations"
            :key="integration.key"
            class="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium text-ink">
                {{ integrationLabel(integration.label, integration.label_ar) }}
              </p>
              <p class="font-mono text-caption text-subtle">{{ integration.key }}</p>
              <p v-if="integration.summary" class="mt-1 text-small text-muted">{{ integration.summary }}</p>
              <dl v-if="metadataPairs(integration.metadata).length > 0" class="mt-2 grid gap-1 text-caption">
                <div v-for="[key, value] in metadataPairs(integration.metadata)" :key="key" class="flex justify-between gap-3">
                  <dt class="capitalize text-subtle">{{ key }}</dt>
                  <dd class="truncate text-muted">{{ value }}</dd>
                </div>
              </dl>
            </div>
            <div class="sm:text-end">
              <BaseBadge :tone="infrastructureTone(integration.tone)" size="sm" dot>
                {{ integration.state_label || integrationLabel(integration.state) }}
              </BaseBadge>
              <p class="mt-1 text-caption text-subtle">
                {{ integration.checked_at ? formatDateTime(integration.checked_at) : t('infrastructure.neverChecked') }}
              </p>
            </div>
          </li>
        </ul>
        <BaseEmptyState
          v-else
          compact
          :title="t('infrastructure.health.noIntegrationsTitle')"
          :description="t('infrastructure.health.noIntegrationsBody')"
          :icon="Activity"
        />
      </BaseCard>
    </template>
  </div>
</template>
