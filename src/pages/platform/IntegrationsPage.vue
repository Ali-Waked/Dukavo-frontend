<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { statusTone } from '@/utils/status'
import { formatDateTime } from '@/utils/format'
import {
  fetchPlatformIntegration,
  fetchPlatformIntegrations,
  recheckPlatformIntegration,
} from '@/services/integrationService'
import type {
  ChannelHealth,
  PlatformChannelDetail,
  PlatformChannelSummary,
} from '@/types/integrations'

/**
 * Platform integration health.
 *
 * Read-only except for an explicit re-check, which calls every provider. The
 * screen answers three questions: which channels exist, which tenant
 * connections are failing, and what did a provider deliver that Dukavo could
 * not process. It never shows a tenant credential.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('integrations_admin.manage'))

const loading = ref(true)
const loadError = ref<string | null>(null)
const channels = ref<PlatformChannelSummary[]>([])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError ? caught.message : t('error.title')
}

const availabilityTone: Record<string, BadgeTone> = {
  available: 'success',
  awaiting_configuration: 'warning',
  awaiting_provider_access: 'info',
}

function availabilityLabel(channel: { availability: string }): string {
  switch (channel.availability) {
    case 'available':
      return t('integrations.availability.available')
    case 'awaiting_configuration':
      return t('integrations.availability.awaitingConfiguration')
    default:
      return t('integrations.availability.awaitingProviderAccess')
  }
}

function healthTone(health: ChannelHealth): BadgeTone {
  switch (health) {
    case 'healthy':
      return 'success'
    case 'degraded':
      return 'warning'
    case 'failing':
      return 'danger'
    default:
      return 'neutral'
  }
}

const totals = computed(() => ({
  connections: channels.value.reduce((sum, channel) => sum + channel.connections, 0),
  connected: channels.value.reduce((sum, channel) => sum + channel.connected, 0),
  failing: channels.value.reduce((sum, channel) => sum + channel.failing, 0),
  unprocessed: channels.value.reduce((sum, channel) => sum + channel.unprocessed_events, 0),
}))

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    channels.value = await fetchPlatformIntegrations()
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

/* ---------------------------------------------------------------- detail */

const detailOpen = ref(false)
const detailLoading = ref(false)
const detailError = ref<string | null>(null)
const detail = ref<PlatformChannelDetail | null>(null)
const rechecking = ref<string | null>(null)

async function openDetail(channel: PlatformChannelSummary): Promise<void> {
  detailOpen.value = true
  detailLoading.value = true
  detailError.value = null
  detail.value = null

  try {
    detail.value = await fetchPlatformIntegration(channel.key)
  } catch (caught) {
    detailError.value = errorMessage(caught)
  } finally {
    detailLoading.value = false
  }
}

async function recheck(channel: PlatformChannelSummary): Promise<void> {
  if (rechecking.value !== null) return
  rechecking.value = channel.key

  try {
    await recheckPlatformIntegration(channel.key)
    toast.success(t('integrations.platform.rechecked', { count: channel.connections }))
    await load()
    if (detail.value?.channel.key === channel.key) {
      detail.value = await fetchPlatformIntegration(channel.key)
    }
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    rechecking.value = null
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader
      :title="t('integrations.platform.title')"
      :description="t('integrations.platform.subtitle')"
    >
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('integrations.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
    </div>

    <BaseEmptyState
      v-else-if="channels.length === 0"
      :icon="ShieldCheck"
      :title="t('integrations.emptyTitle')"
      :description="t('integrations.emptyBody')"
    />

    <template v-else>
      <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-xl border border-line bg-surface p-4">
          <p class="text-caption text-muted">{{ t('integrations.platform.connections') }}</p>
          <p class="mt-1 text-h2 font-semibold text-ink">{{ totals.connections }}</p>
        </div>
        <div class="rounded-xl border border-line bg-surface p-4">
          <p class="text-caption text-muted">{{ t('integrations.platform.connected') }}</p>
          <p class="mt-1 text-h2 font-semibold text-success-ink">{{ totals.connected }}</p>
        </div>
        <div class="rounded-xl border border-line bg-surface p-4">
          <p class="text-caption text-muted">{{ t('integrations.platform.failing') }}</p>
          <p class="mt-1 text-h2 font-semibold" :class="totals.failing > 0 ? 'text-danger-ink' : 'text-ink'">
            {{ totals.failing }}
          </p>
        </div>
        <div class="rounded-xl border border-line bg-surface p-4">
          <p class="text-caption text-muted">{{ t('integrations.platform.unprocessed') }}</p>
          <p class="mt-1 text-h2 font-semibold" :class="totals.unprocessed > 0 ? 'text-warning-ink' : 'text-ink'">
            {{ totals.unprocessed }}
          </p>
        </div>
      </div>

      <div class="mt-4 overflow-x-auto rounded-xl border border-line bg-surface">
        <table class="w-full min-w-[52rem] text-sm">
          <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
            <tr>
              <th scope="col" class="px-4 py-3 text-start font-semibold">
                {{ t('integrations.platform.channel') }}
              </th>
              <th scope="col" class="px-4 py-3 text-start font-semibold">
                {{ t('integrations.availability.available') }}
              </th>
              <th scope="col" class="px-4 py-3 text-start font-semibold">
                {{ t('integrations.platform.connections') }}
              </th>
              <th scope="col" class="px-4 py-3 text-start font-semibold">
                {{ t('integrations.platform.connected') }}
              </th>
              <th scope="col" class="px-4 py-3 text-start font-semibold">
                {{ t('integrations.platform.failing') }}
              </th>
              <th scope="col" class="px-4 py-3 text-start font-semibold">
                {{ t('integrations.platform.unprocessed') }}
              </th>
              <th scope="col" class="px-4 py-3 text-start font-semibold">
                {{ t('integrations.credentialsTitle') }}
              </th>
              <th scope="col" class="px-4 py-3 text-end font-semibold">
                <span class="sr-only">{{ t('action.edit') }}</span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr v-for="channel in channels" :key="channel.key">
              <td class="px-4 py-3">
                <p class="font-semibold text-ink">{{ channel.name }}</p>
                <p class="font-mono text-caption text-subtle">{{ channel.provider }}</p>
              </td>
              <td class="px-4 py-3">
                <BaseBadge :tone="availabilityTone[channel.availability] ?? 'neutral'" size="sm">
                  {{ availabilityLabel(channel) }}
                </BaseBadge>
              </td>
              <td class="px-4 py-3 tabular-nums text-ink">{{ channel.connections }}</td>
              <td class="px-4 py-3 tabular-nums text-ink">{{ channel.connected }}</td>
              <td class="px-4 py-3 tabular-nums" :class="channel.failing > 0 ? 'font-semibold text-danger-ink' : 'text-ink'">
                {{ channel.failing }}
              </td>
              <td class="px-4 py-3 tabular-nums" :class="channel.unprocessed_events > 0 ? 'font-semibold text-warning-ink' : 'text-ink'">
                {{ channel.unprocessed_events }}
              </td>
              <td class="px-4 py-3">
                <BaseBadge :tone="channel.platform_configured ? 'success' : 'warning'" size="sm">
                  {{
                    channel.platform_configured
                      ? t('integrations.platform.platformConfigured')
                      : t('integrations.platform.platformNotConfigured')
                  }}
                </BaseBadge>
              </td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-end gap-1">
                  <BaseButton
                    v-if="canManage"
                    variant="ghost"
                    size="sm"
                    :icon="RefreshCw"
                    :loading="rechecking === channel.key"
                    @click="recheck(channel)"
                  >
                    {{ t('integrations.platform.recheck') }}
                  </BaseButton>
                  <BaseButton
                    variant="ghost"
                    size="sm"
                    :icon="ExternalLink"
                    @click="openDetail(channel)"
                  >
                    {{ t('action.view') }}
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- Channel detail -->
    <BaseModal
      :open="detailOpen"
      :title="t('integrations.platform.detailTitle', { channel: detail?.channel.name ?? '' })"
      :description="detail?.channel.notes"
      size="xl"
      @close="detailOpen = false"
    >
      <BaseAlert v-if="detailError" tone="danger">{{ detailError }}</BaseAlert>

      <div v-else-if="detailLoading" class="space-y-3">
        <BaseSkeleton block height="h-12" />
        <BaseSkeleton block height="h-12" />
      </div>

      <div v-else-if="detail" class="space-y-5">
        <div class="flex flex-wrap items-center gap-2">
          <BaseBadge :tone="availabilityTone[detail.channel.availability] ?? 'neutral'">
            {{ availabilityLabel(detail.channel) }}
          </BaseBadge>
          <BaseBadge :tone="detail.channel.platform_configured ? 'success' : 'warning'">
            {{
              detail.channel.platform_configured
                ? t('integrations.platform.platformConfigured')
                : t('integrations.platform.platformNotConfigured')
            }}
          </BaseBadge>
          <span class="font-mono text-caption text-subtle">{{ detail.channel.provider }}</span>
        </div>

        <section>
          <h3 class="text-sm font-semibold text-ink">{{ t('integrations.connectionsTitle') }}</h3>

          <p v-if="detail.connections.length === 0" class="mt-2 text-sm text-muted">
            {{ t('integrations.platform.noConnections') }}
          </p>

          <ul v-else class="mt-2 divide-y divide-line rounded-lg border border-line">
            <li
              v-for="connection in detail.connections"
              :key="connection.id"
              class="flex flex-wrap items-start justify-between gap-3 p-3"
            >
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="text-sm font-semibold text-ink">{{ connection.name }}</p>
                  <BaseBadge :tone="statusTone(connection.status)" size="sm" dot>
                    {{ t(`integrations.status.${connection.status}`) }}
                  </BaseBadge>
                  <BaseBadge :tone="healthTone(connection.health)" size="sm">
                    {{ t(`integrations.health.${connection.health}`) }}
                  </BaseBadge>
                </div>
                <p class="mt-1 text-caption text-muted">
                  {{ connection.tenant ?? '—' }}
                  <template v-if="connection.external_account_id">
                    · <span class="font-mono">{{ connection.external_account_id }}</span>
                  </template>
                </p>
                <p class="mt-0.5 text-caption text-subtle">
                  {{ t('integrations.lastChecked') }}:
                  {{ connection.last_health_check_at ? formatDateTime(connection.last_health_check_at) : t('integrations.neverChecked') }}
                </p>
                <p v-if="connection.error_message" class="mt-1 flex items-start gap-1.5 text-caption text-danger">
                  <AlertTriangle class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ connection.error_message }}</span>
                </p>
              </div>
            </li>
          </ul>
        </section>

        <section>
          <h3 class="text-sm font-semibold text-ink">{{ t('integrations.platform.eventsTitle') }}</h3>
          <p class="mt-1 text-sm text-muted">{{ t('integrations.platform.eventsBody') }}</p>

          <p v-if="detail.unprocessed_events.length === 0" class="mt-2 text-sm text-success-ink">
            {{ t('integrations.platform.noEvents') }}
          </p>

          <ul v-else class="mt-2 divide-y divide-line rounded-lg border border-line">
            <li
              v-for="event in detail.unprocessed_events"
              :key="event.id"
              class="p-3"
            >
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-caption text-ink">{{ event.event_type }}</span>
                <span class="text-caption text-subtle">· {{ event.tenant_id }}</span>
                <span class="text-caption text-subtle">· {{ formatDateTime(event.created_at) }}</span>
              </div>
              <p v-if="event.failure" class="mt-1 text-caption text-danger">{{ event.failure }}</p>
            </li>
          </ul>
        </section>
      </div>
    </BaseModal>
  </div>
</template>
