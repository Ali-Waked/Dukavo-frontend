<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Activity, Eye, RefreshCw, Search, Send } from '@/components/icons'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  fetchNotificationDeliveries,
  fetchNotificationDelivery,
  fetchNotificationOps,
  retryNotificationDelivery,
} from '@/services/notificationAdminService'
import type { Paginated } from '@/types/api'
import type {
  NotificationDelivery,
  NotificationDeliveryChannel,
  NotificationDeliveryStatus,
  NotificationOpsSummary,
} from '@/types/notificationAdmin'
import { formatDateTime } from '@/utils/format'

/**
 * Platform delivery monitoring.
 *
 * Answers the operator question "did this actually go out?" across every
 * workspace and channel. Message bodies are deliberately absent; a retry is a
 * narrow, audited action for a recorded transient failure on a channel with a
 * transport, and a second click is refused because the row leaves `failed`
 * before the request returns.
 */

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const PER_PAGE = 20

const rows = ref<NotificationDelivery[]>([])
const meta = ref<Paginated<NotificationDelivery>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)

const statusFilter = ref('')
const channelFilter = ref('')
const eventFilter = ref('')
const tenantFilter = ref('')
const search = ref('')
const from = ref('')
const to = ref('')
const debouncedSearch = useDebounce(search, 300)
const debouncedEvent = useDebounce(eventFilter, 300)

/**
 * Counts across the whole platform, not just the current page.
 *
 * Fetched alongside the ledger but independently: a filter change paginates
 * rows, it does not change what the last 24 hours looked like. A failure here
 * is silent because the ledger itself still works.
 */
const ops = ref<NotificationOpsSummary | null>(null)

async function loadOps(): Promise<void> {
  try {
    ops.value = await fetchNotificationOps()
  } catch {
    ops.value = null
  }
}

function refresh(): void {
  void load()
  void loadOps()
}

const STATUSES: NotificationDeliveryStatus[] = [
  'pending',
  'queued',
  'processing',
  'sent',
  'delivered',
  'failed',
  'skipped',
  'cancelled',
]

const CHANNELS: NotificationDeliveryChannel[] = ['mail', 'push', 'whatsapp']

const canManage = computed(() => auth.can('notifications.manage'))

const statusOptions = computed(() => [
  { value: '', label: t('platform.deliveries.anyStatus') },
  ...STATUSES.map((status) => ({
    value: status,
    label: tDynamic('platform.deliveries.status', status),
  })),
])

const channelOptions = computed(() => [
  { value: '', label: t('platform.deliveries.anyChannel') },
  ...CHANNELS.map((channel) => ({
    value: channel,
    label: tDynamic('platform.deliveries.channel', channel),
  })),
])

const columns = computed<TableColumn[]>(() => [
  { key: 'created_at', label: t('platform.deliveries.createdAt'), width: '11rem' },
  { key: 'event_key', label: t('platform.deliveries.event') },
  { key: 'channel', label: t('platform.deliveries.channelLabel'), width: '7rem' },
  { key: 'recipient', label: t('platform.deliveries.recipient') },
  { key: 'tenant', label: t('platform.deliveries.tenant') },
  { key: 'status', label: t('common.status'), width: '8rem' },
  { key: 'attempts', label: t('platform.deliveries.attempts'), width: '6rem', align: 'center' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '8rem' },
])

const hasFilters = computed(
  () =>
    statusFilter.value !== '' ||
    channelFilter.value !== '' ||
    eventFilter.value.trim() !== '' ||
    tenantFilter.value.trim() !== '' ||
    search.value.trim() !== '' ||
    from.value !== '' ||
    to.value !== '',
)

const STATUS_TONES: Record<NotificationDeliveryStatus, 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'> = {
  pending: 'neutral',
  queued: 'info',
  processing: 'brand',
  sent: 'success',
  delivered: 'success',
  failed: 'danger',
  skipped: 'neutral',
  cancelled: 'neutral',
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const tenantId = Number(tenantFilter.value.trim())

    const result = await fetchNotificationDeliveries({
      status: (statusFilter.value || undefined) as NotificationDeliveryStatus | undefined,
      channel: (channelFilter.value || undefined) as NotificationDeliveryChannel | undefined,
      event_key: debouncedEvent.value.trim() || undefined,
      tenant_id: Number.isInteger(tenantId) && tenantId > 0 ? tenantId : undefined,
      search: debouncedSearch.value.trim() || undefined,
      from: from.value || undefined,
      to: to.value || undefined,
      page: page.value,
      per_page: PER_PAGE,
    })

    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
  void loadOps()
})

watch([statusFilter, channelFilter, debouncedEvent, debouncedSearch, from, to, tenantFilter], () => {
  page.value = 1
  void load()
})
watch(page, load)

function clearFilters(): void {
  statusFilter.value = ''
  channelFilter.value = ''
  eventFilter.value = ''
  tenantFilter.value = ''
  search.value = ''
  from.value = ''
  to.value = ''
}

function statusTone(status: NotificationDeliveryStatus) {
  return STATUS_TONES[status] ?? 'neutral'
}

/* ----------------------------------------------------------------- details */

const detailOpen = ref(false)
const detailLoading = ref(false)
const detail = ref<NotificationDelivery | null>(null)

async function openDetail(delivery: NotificationDelivery): Promise<void> {
  detail.value = delivery
  detailOpen.value = true
  detailLoading.value = true

  try {
    detail.value = await fetchNotificationDelivery(delivery.id)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    detailLoading.value = false
  }
}

function replace(updated: NotificationDelivery): void {
  const index = rows.value.findIndex((row) => row.id === updated.id)
  if (index !== -1) {
    rows.value[index] = updated
  }
  if (detail.value?.id === updated.id) {
    detail.value = updated
  }
}

/* ------------------------------------------------------------------- retry */

const retryTarget = ref<NotificationDelivery | null>(null)
const retrying = ref(false)

async function retry(): Promise<void> {
  if (!retryTarget.value) return

  retrying.value = true

  try {
    const updated = await retryNotificationDelivery(retryTarget.value.id)
    replace(updated)
    retryTarget.value = null
    toast.success(t('platform.deliveries.retried'))
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    retrying.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platform.deliveries.title')"
      :description="t('platform.deliveries.subtitle')"
    >
      <template #actions>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="refresh">
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <div v-if="ops" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div class="surface p-4">
        <p class="text-caption text-muted">{{ t('platform.deliveries.ops.devices') }}</p>
        <p class="mt-1 text-heading font-semibold text-ink">{{ ops.devices.active }}</p>
        <p class="mt-0.5 text-caption text-subtle">
          {{ t('platform.deliveries.ops.devicesHint', { total: ops.devices.total, revoked: ops.devices.revoked }) }}
        </p>
      </div>
      <div class="surface p-4">
        <p class="text-caption text-muted">{{ t('platform.deliveries.ops.failures') }}</p>
        <p class="mt-1 text-heading font-semibold" :class="ops.deliveries.failed > 0 ? 'text-danger-ink' : 'text-ink'">
          {{ ops.deliveries.failed }}
        </p>
        <p class="mt-0.5 text-caption text-subtle">
          {{ t('platform.deliveries.ops.failuresHint', { count: ops.deliveries.retryable_failures, hours: ops.window_hours }) }}
        </p>
      </div>
      <div class="surface p-4">
        <p class="text-caption text-muted">{{ t('platform.deliveries.ops.channels') }}</p>
        <p class="mt-1 text-heading font-semibold text-ink">{{ ops.deliveries.total }}</p>
        <p class="mt-0.5 text-caption text-subtle">
          {{ t('platform.deliveries.ops.channelsHint', { hours: ops.window_hours, sent: ops.deliveries.sent }) }}
        </p>
      </div>
      <div class="surface p-4">
        <p class="text-caption text-muted">{{ t('platform.deliveries.ops.created') }}</p>
        <p class="mt-1 text-heading font-semibold text-ink">{{ ops.notifications.created_last_24h }}</p>
        <p class="mt-0.5 text-caption text-subtle">
          {{ t('platform.deliveries.ops.createdHint', { hours: ops.window_hours }) }}
        </p>
      </div>
    </div>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="refresh">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div class="surface space-y-3 p-4">
      <div class="flex flex-wrap items-end gap-3">
        <BaseInput
          v-model="search"
          class="min-w-56 flex-1"
          type="search"
          :label="t('filter.search')"
          :placeholder="t('platform.deliveries.searchPlaceholder')"
        />
        <BaseSelect v-model="statusFilter" class="w-44" :label="t('common.status')" :options="statusOptions" />
        <BaseSelect v-model="channelFilter" class="w-40" :label="t('platform.deliveries.channelLabel')" :options="channelOptions" />
        <BaseInput v-model="tenantFilter" class="w-40" type="number" :label="t('platform.deliveries.tenantId')" />
      </div>

      <div class="flex flex-wrap items-end gap-3">
        <BaseInput
          v-model="eventFilter"
          class="min-w-56 flex-1"
          :label="t('platform.deliveries.event')"
          :placeholder="t('platform.deliveries.eventPlaceholder')"
        />
        <BaseInput v-model="from" class="w-44" type="date" :label="t('platform.deliveries.from')" />
        <BaseInput v-model="to" class="w-44" type="date" :label="t('platform.deliveries.to')" />
        <BaseButton v-if="hasFilters" variant="ghost" @click="clearFilters">
          {{ t('action.clearAll') }}
        </BaseButton>
      </div>

      <p v-if="meta" class="text-caption text-subtle">
        {{ t('notifications.center.total', { count: meta.total }) }}
      </p>
    </div>

    <div class="surface overflow-x-auto">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="delivery in rows" :key="delivery.id">
          <td class="whitespace-nowrap px-4 py-3 text-muted tabular-nums">
            {{ formatDateTime(delivery.created_at) }}
          </td>

          <td class="px-4 py-3">
            <span class="block font-mono text-caption text-ink">{{ delivery.event_key ?? '—' }}</span>
          </td>

          <td class="whitespace-nowrap px-4 py-3 text-muted">
            {{ tDynamic('platform.deliveries.channel', delivery.channel) }}
          </td>

          <td class="px-4 py-3">
            <span class="block font-medium text-ink">{{ delivery.recipient.name ?? '—' }}</span>
            <span class="block font-mono text-caption text-subtle">{{ delivery.recipient.ref ?? '—' }}</span>
          </td>

          <td class="px-4 py-3 text-muted">
            {{ delivery.tenant?.name ?? t('platform.deliveries.noTenant') }}
          </td>

          <td class="whitespace-nowrap px-4 py-3">
            <BaseBadge :tone="statusTone(delivery.status)" dot>
              {{ tDynamic('platform.deliveries.status', delivery.status) }}
            </BaseBadge>
          </td>

          <td class="px-4 py-3 text-center text-muted tabular-nums">{{ delivery.attempts }}</td>

          <td class="px-4 py-3">
            <div class="flex justify-end gap-1">
              <button
                type="button"
                class="btn-icon text-muted hover:bg-surface-2"
                :aria-label="t('platform.deliveries.details')"
                :title="t('platform.deliveries.details')"
                @click="openDetail(delivery)"
              >
                <Eye class="size-5" />
              </button>

              <BaseButton
                v-if="canManage && delivery.retryable"
                size="sm"
                variant="secondary"
                :icon="Send"
                @click="retryTarget = delivery"
              >
                {{ t('platform.deliveries.retry') }}
              </BaseButton>
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            v-if="hasFilters"
            :icon="Search"
            :title="t('common.noResults')"
          >
            <template #action>
              <BaseButton variant="secondary" @click="clearFilters">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else
            :icon="Activity"
            :title="t('platform.deliveries.empty')"
            :description="t('platform.deliveries.emptyBody')"
          />
        </template>
      </BaseTable>
    </div>

    <BasePagination
      v-if="meta && meta.last_page > 1"
      :meta="meta"
      :disabled="loading"
      @change="page = $event"
    />

    <!-- details -->
    <BaseModal
      :open="detailOpen"
      :title="t('platform.deliveries.detailsTitle')"
      size="lg"
      @close="detailOpen = false"
    >
      <div v-if="detailLoading" class="grid place-items-center py-16">
        <span class="size-8 animate-spin rounded-full border-2 border-line border-t-brand-700" />
      </div>

      <div v-else-if="detail" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <BaseBadge :tone="statusTone(detail.status)" dot>{{ detail.status_label }}</BaseBadge>
          <BaseBadge tone="neutral">{{ tDynamic('platform.deliveries.channel', detail.channel) }}</BaseBadge>
          <span class="font-mono text-caption text-subtle">{{ detail.event_key }}</span>
        </div>

        <dl class="grid gap-3 text-small sm:grid-cols-2">
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.provider') }}</dt>
            <dd class="font-medium text-ink">{{ detail.provider }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.recipient') }}</dt>
            <dd class="font-medium text-ink">
              {{ detail.recipient.name ?? '—' }}
              <span class="block font-mono text-caption text-subtle">{{ detail.recipient.ref ?? '—' }}</span>
            </dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.tenant') }}</dt>
            <dd class="font-medium text-ink">{{ detail.tenant?.name ?? t('platform.deliveries.noTenant') }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.attempts') }}</dt>
            <dd class="font-medium text-ink">{{ detail.attempts }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.providerMessageId') }}</dt>
            <dd class="break-all font-mono text-caption text-ink">{{ detail.provider_message_id ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.failureType') }}</dt>
            <dd class="font-medium text-ink">
              {{ detail.failure_type
                ? tDynamic('platform.deliveries.failure', detail.failure_type)
                : '—' }}
            </dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.queuedAt') }}</dt>
            <dd class="text-ink">{{ formatDateTime(detail.queued_at) }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.sentAt') }}</dt>
            <dd class="text-ink">{{ formatDateTime(detail.sent_at) }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.deliveredAt') }}</dt>
            <dd class="text-ink">{{ formatDateTime(detail.delivered_at) }}</dd>
          </div>
          <div>
            <dt class="text-caption text-muted">{{ t('platform.deliveries.failedAt') }}</dt>
            <dd class="text-ink">{{ formatDateTime(detail.failed_at) }}</dd>
          </div>
        </dl>

        <div>
          <p class="text-caption text-muted">{{ t('platform.deliveries.error') }}</p>
          <p
            class="mt-1 rounded-lg border border-line bg-surface-2 p-3 text-small"
            :class="detail.error ? 'text-danger-ink' : 'text-subtle'"
          >
            {{ detail.error ?? t('platform.deliveries.noError') }}
          </p>
        </div>

        <div class="flex justify-between gap-2 border-t border-line pt-4">
          <BaseButton variant="ghost" @click="detailOpen = false">{{ t('action.close') }}</BaseButton>
          <BaseButton
            v-if="canManage && detail.retryable"
            :icon="Send"
            @click="retryTarget = detail"
          >
            {{ t('platform.deliveries.retry') }}
          </BaseButton>
        </div>
      </div>
    </BaseModal>

    <!-- retry -->
    <BaseModal
      :open="retryTarget !== null"
      :title="t('platform.deliveries.retryTitle')"
      @close="retryTarget = null"
    >
      <p class="text-small text-muted">{{ t('platform.deliveries.retryBody') }}</p>
      <div class="mt-5 flex justify-end gap-2">
        <BaseButton variant="ghost" @click="retryTarget = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="retrying" :icon="Send" @click="retry">
          {{ t('platform.deliveries.retry') }}
        </BaseButton>
      </div>
    </BaseModal>
  </div>
</template>
