<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  Bell,
  CalendarDays,
  Eye,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from '@/components/icons'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  cancelNotificationCampaign,
  countNotificationCampaignAudience,
  createNotificationCampaign,
  deleteNotificationCampaign,
  fetchNotificationCampaignStats,
  fetchNotificationCampaigns,
  previewNotificationCampaign,
  publishNotificationCampaign,
  scheduleNotificationCampaign,
  updateNotificationCampaign,
} from '@/services/notificationCampaignService'
import type { Paginated } from '@/types/api'
import type {
  NotificationCampaign,
  NotificationCampaignChannel,
  NotificationCampaignPayload,
  NotificationCampaignStats,
  NotificationCampaignStatus,
} from '@/types/notificationCampaign'
import type { NotificationPriority, NotificationSeverity } from '@/types/notifications'
import { formatDateTime } from '@/utils/format'

/**
 * Platform announcement administration.
 *
 * Drafts, previews, schedules and publishes Dukavo's own broadcasts, and shows
 * delivery progress per recipient so a failure is inspectable rather than a
 * silent counter. Merchants never reach this page; the route requires a
 * platform operator and the backend additionally checks the notification
 * permission on every call.
 */

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const rows = ref<NotificationCampaign[]>([])
const meta = ref<Paginated<NotificationCampaign>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)

const statusFilter = ref('')
const search = ref('')
const debouncedSearch = useDebounce(search, 300)

const canManage = computed(() => auth.can('notifications.manage'))

const CATEGORIES = [
  'announcements',
  'reports',
  'product',
  'security',
  'approvals',
  'orders',
  'inventory',
  'messages',
] as const

const CHANNELS: NotificationCampaignChannel[] = ['in_app', 'push', 'mail']

const statusOptions = computed(() => [
  { value: '', label: t('platform.campaigns.status.any') },
  ...(
    ['draft', 'scheduled', 'publishing', 'published', 'completed', 'cancelled', 'failed'] as NotificationCampaignStatus[]
  ).map((status) => ({ value: status, label: tDynamic('platform.campaigns.status', status) })),
])

const categoryOptions = computed(() =>
  CATEGORIES.map((category) => ({
    value: category,
    label: tDynamic('notifications.center.category', category),
  })),
)

const severityOptions = computed(() => [
  { value: 'info', label: t('notifications.center.severity.info') },
  { value: 'success', label: t('notifications.center.severity.success') },
  { value: 'warning', label: t('notifications.center.severity.warning') },
  { value: 'critical', label: t('notifications.center.severity.critical') },
])

const priorityOptions = computed(() => [
  { value: 'low', label: t('platform.campaigns.priority.low') },
  { value: 'normal', label: t('platform.campaigns.priority.normal') },
  { value: 'high', label: t('platform.campaigns.priority.high') },
  { value: 'critical', label: t('platform.campaigns.priority.critical') },
])

const audienceOptions = computed(() => [
  { value: 'all', label: t('platform.campaigns.audience.all') },
  { value: 'tenants', label: t('platform.campaigns.audience.tenants') },
  { value: 'users', label: t('platform.campaigns.audience.users') },
])

const STATUS_TONES: Record<NotificationCampaignStatus, 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'> = {
  draft: 'neutral',
  scheduled: 'info',
  publishing: 'brand',
  published: 'brand',
  completed: 'success',
  cancelled: 'neutral',
  failed: 'danger',
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const result = await fetchNotificationCampaigns({
      status: statusFilter.value || undefined,
      search: debouncedSearch.value.trim() || undefined,
      page: page.value,
      per_page: 15,
    })
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch([statusFilter, debouncedSearch], () => {
  page.value = 1
  void load()
})
watch(page, load)

/* ------------------------------------------------------------------ form */

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)

const title = ref('')
const body = ref('')
const category = ref<string>('announcements')
const severity = ref<NotificationSeverity>('info')
const priority = ref<NotificationPriority>('normal')
const actionUrl = ref('')
const isMarketing = ref(false)
const audienceType = ref<'all' | 'tenants' | 'users'>('all')
const tenantIds = ref('')
const userIds = ref('')
const excludeIds = ref('')
const selectedChannels = ref<NotificationCampaignChannel[]>(['in_app'])
const scheduledAt = ref('')

const previewOpen = ref(false)
const previewTitle = ref('')
const previewBody = ref('')
const audienceCount = ref<number | null>(null)

function idsFrom(value: string): number[] {
  return value
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((id) => Number.isInteger(id) && id > 0)
}

function resetForm(): void {
  editingId.value = null
  title.value = ''
  body.value = ''
  category.value = 'announcements'
  severity.value = 'info'
  priority.value = 'normal'
  actionUrl.value = ''
  isMarketing.value = false
  audienceType.value = 'all'
  tenantIds.value = ''
  userIds.value = ''
  excludeIds.value = ''
  selectedChannels.value = ['in_app']
  scheduledAt.value = ''
  formError.value = null
  audienceCount.value = null
}

function openCreate(): void {
  resetForm()
  formOpen.value = true
}

function openEdit(campaign: NotificationCampaign): void {
  resetForm()
  editingId.value = campaign.id
  title.value = campaign.title
  body.value = campaign.body
  category.value = campaign.category
  severity.value = campaign.severity
  priority.value = campaign.priority
  actionUrl.value = campaign.action_url ?? ''
  isMarketing.value = campaign.is_marketing
  audienceType.value = campaign.audience.type
  tenantIds.value = (campaign.audience.tenant_ids ?? []).join(', ')
  userIds.value = (campaign.audience.user_ids ?? []).join(', ')
  excludeIds.value = (campaign.audience.exclude_user_ids ?? []).join(', ')
  selectedChannels.value = [...campaign.channels]
  formOpen.value = true
}

function toggleChannel(channel: NotificationCampaignChannel, enabled: boolean): void {
  selectedChannels.value = enabled
    ? [...new Set([...selectedChannels.value, channel])]
    : selectedChannels.value.filter((entry) => entry !== channel)
}

function isChannelSelected(channel: NotificationCampaignChannel): boolean {
  return selectedChannels.value.includes(channel)
}

function buildPayload(): NotificationCampaignPayload {
  const audience: NotificationCampaignPayload['audience'] = { type: audienceType.value }

  if (audienceType.value === 'tenants') {
    audience.tenant_ids = idsFrom(tenantIds.value)
  }

  if (audienceType.value === 'users') {
    audience.user_ids = idsFrom(userIds.value)
  }

  const excluded = idsFrom(excludeIds.value)

  if (excluded.length > 0) {
    audience.exclude_user_ids = excluded
  }

  return {
    title: title.value.trim(),
    body: body.value.trim(),
    category: category.value,
    severity: severity.value,
    priority: priority.value,
    action_url: actionUrl.value.trim() || null,
    channels: selectedChannels.value,
    audience,
    is_marketing: isMarketing.value,
    ...(scheduledAt.value
      ? { scheduled_at: new Date(scheduledAt.value).toISOString() }
      : {}),
  }
}

async function save(): Promise<void> {
  formError.value = null

  if (selectedChannels.value.length === 0) {
    formError.value = t('platform.campaigns.channelRequired')
    return
  }

  saving.value = true

  try {
    if (editingId.value === null) {
      await createNotificationCampaign(buildPayload())
      toast.success(t('platform.campaigns.created'))
    } else {
      await updateNotificationCampaign(editingId.value, buildPayload())
      toast.success(t('platform.campaigns.updated'))
    }

    formOpen.value = false
    await load()
  } catch (caught) {
    formError.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

async function runPreview(): Promise<void> {
  try {
    const result = await previewNotificationCampaign({
      title: title.value,
      body: body.value,
    })
    previewTitle.value = result.title
    previewBody.value = result.body
    previewOpen.value = true
  } catch (caught) {
    formError.value = errorMessage(caught)
  }
}

async function refreshAudienceCount(): Promise<void> {
  try {
    audienceCount.value = (
      await countNotificationCampaignAudience(buildPayload().audience)
    ).count
  } catch {
    audienceCount.value = null
  }
}

/* -------------------------------------------------------------- lifecycle */

type PendingAction = 'publish' | 'cancel' | 'delete'

const pending = ref<{ action: PendingAction; campaign: NotificationCampaign } | null>(null)
const pendingBusy = ref(false)
const scheduleTarget = ref<NotificationCampaign | null>(null)
const scheduleValue = ref('')
const scheduleBusy = ref(false)

const pendingCopy = computed(() => {
  if (!pending.value) return { title: '', body: '', confirm: '' }

  const labels: Record<PendingAction, [string, string, string]> = {
    publish: [
      t('platform.campaigns.confirm.publishTitle'),
      t('platform.campaigns.confirm.publishBody'),
      t('platform.campaigns.publish'),
    ],
    cancel: [
      t('platform.campaigns.confirm.cancelTitle'),
      t('platform.campaigns.confirm.cancelBody'),
      t('platform.campaigns.cancel'),
    ],
    delete: [
      t('platform.campaigns.confirm.deleteTitle'),
      t('platform.campaigns.confirm.deleteBody'),
      t('platform.campaigns.delete'),
    ],
  }

  const [heading, description, confirm] = labels[pending.value.action]

  return { title: heading, body: description, confirm }
})

async function runPending(): Promise<void> {
  if (!pending.value) return

  pendingBusy.value = true

  try {
    const { action, campaign } = pending.value

    if (action === 'publish') {
      await publishNotificationCampaign(campaign.id)
      toast.success(t('platform.campaigns.published'))
    } else if (action === 'cancel') {
      await cancelNotificationCampaign(campaign.id)
      toast.success(t('platform.campaigns.cancelled'))
    } else {
      await deleteNotificationCampaign(campaign.id)
      toast.success(t('platform.campaigns.deleted'))
    }

    pending.value = null
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    pendingBusy.value = false
  }
}

function openSchedule(campaign: NotificationCampaign): void {
  scheduleTarget.value = campaign
  scheduleValue.value = ''
}

async function saveSchedule(): Promise<void> {
  if (!scheduleTarget.value || !scheduleValue.value) return

  scheduleBusy.value = true

  try {
    await scheduleNotificationCampaign(
      scheduleTarget.value.id,
      new Date(scheduleValue.value).toISOString(),
    )
    toast.success(t('platform.campaigns.scheduled'))
    scheduleTarget.value = null
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    scheduleBusy.value = false
  }
}

/* ------------------------------------------------------------------ stats */

const statsTarget = ref<NotificationCampaign | null>(null)
const stats = ref<NotificationCampaignStats | null>(null)
const statsLoading = ref(false)

async function openStats(campaign: NotificationCampaign): Promise<void> {
  statsTarget.value = campaign
  stats.value = null
  statsLoading.value = true

  try {
    stats.value = await fetchNotificationCampaignStats(campaign.id)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    statsLoading.value = false
  }
}

function statusTone(status: NotificationCampaignStatus) {
  return STATUS_TONES[status] ?? 'neutral'
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platform.campaigns.title')"
      :description="t('platform.campaigns.subtitle')"
    >
      <template #actions>
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">
          {{ t('platform.campaigns.new') }}
        </BaseButton>
      </template>
    </PageHeader>

    <div class="surface flex flex-wrap items-end justify-between gap-3 p-4">
      <div class="flex flex-wrap items-end gap-3">
        <BaseInput v-model="search" class="w-64" :label="t('action.search')" :placeholder="t('platform.campaigns.searchPlaceholder')" />
        <BaseSelect v-model="statusFilter" class="w-48" :label="t('common.status')" :options="statusOptions" />
      </div>

      <span v-if="meta" class="text-caption text-subtle">
        {{ t('notifications.center.total', { count: meta.total }) }}
      </span>
    </div>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div v-if="loading && rows.length === 0" class="grid place-items-center py-24">
      <span class="size-8 animate-spin rounded-full border-2 border-line border-t-brand-700" />
    </div>

    <BaseEmptyState
      v-else-if="rows.length === 0"
      :icon="Bell"
      :title="t('platform.campaigns.empty')"
      :description="t('platform.campaigns.emptyBody')"
    />

    <div v-else class="space-y-4">
      <article v-for="campaign in rows" :key="campaign.id" class="surface p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-h4 font-semibold text-ink">{{ campaign.title }}</h2>
              <BaseBadge :tone="statusTone(campaign.status)">{{ campaign.status_label }}</BaseBadge>
              <BaseBadge v-if="campaign.is_marketing" tone="warning">
                {{ t('platform.campaigns.marketing') }}
              </BaseBadge>
            </div>
            <p class="mt-1 line-clamp-2 max-w-3xl text-small text-muted">{{ campaign.body }}</p>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-1">
            <BaseButton size="sm" variant="ghost" :icon="Eye" @click="openStats(campaign)">
              {{ t('platform.campaigns.report') }}
            </BaseButton>

            <BaseButton
              v-if="canManage && campaign.can_publish"
              size="sm"
              variant="secondary"
              :icon="Send"
              @click="pending = { action: 'publish', campaign }"
            >
              {{ t('platform.campaigns.publish') }}
            </BaseButton>

            <BaseButton
              v-if="canManage && campaign.can_edit"
              size="sm"
              variant="secondary"
              :icon="CalendarDays"
              @click="openSchedule(campaign)"
            >
              {{ t('platform.campaigns.schedule') }}
            </BaseButton>

            <BaseButton
              v-if="canManage && campaign.can_edit"
              size="sm"
              variant="secondary"
              @click="openEdit(campaign)"
            >
              {{ t('action.edit') }}
            </BaseButton>

            <BaseButton
              v-if="canManage && campaign.can_cancel"
              size="sm"
              variant="ghost"
              :icon="XCircle"
              @click="pending = { action: 'cancel', campaign }"
            >
              {{ t('platform.campaigns.cancel') }}
            </BaseButton>

            <BaseButton
              v-if="canManage && campaign.can_edit"
              size="sm"
              variant="ghost"
              :icon="Trash2"
              @click="pending = { action: 'delete', campaign }"
            >
              {{ t('platform.campaigns.delete') }}
            </BaseButton>
          </div>
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-3 text-caption text-muted sm:grid-cols-4 lg:grid-cols-6">
          <div>
            <dt>{{ t('platform.campaigns.channelsLabel') }}</dt>
            <dd class="font-medium text-ink">{{ campaign.channels.join(' · ') }}</dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.audienceLabel') }}</dt>
            <dd class="font-medium text-ink">
              {{ tDynamic('platform.campaigns.audience', campaign.audience.type) }}
            </dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.recipients') }}</dt>
            <dd class="font-medium text-ink">{{ campaign.counts.total }}</dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.sent') }}</dt>
            <dd class="font-medium text-success-ink">{{ campaign.counts.sent }}</dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.failed') }}</dt>
            <dd class="font-medium" :class="campaign.counts.failed > 0 ? 'text-danger-ink' : 'text-ink'">
              {{ campaign.counts.failed }}
            </dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.when') }}</dt>
            <dd class="font-medium text-ink">
              {{ formatDateTime(campaign.scheduled_at ?? campaign.published_at ?? campaign.created_at) }}
            </dd>
          </div>
        </dl>
      </article>

      <BasePagination
        v-if="meta && meta.last_page > 1"
        :meta="meta"
        :disabled="loading"
        @change="page = $event"
      />
    </div>

    <!-- create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('platform.campaigns.new') : t('platform.campaigns.edit')"
      size="lg"
      @close="formOpen = false"
    >
      <div class="space-y-4">
        <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
          {{ formError }}
        </BaseAlert>

        <BaseInput v-model="title" :label="t('platform.campaigns.field.title')" required />
        <BaseTextarea v-model="body" :label="t('platform.campaigns.field.body')" :rows="5" required />
        <p class="text-caption text-subtle">{{ t('platform.campaigns.placeholders') }}</p>

        <div class="grid gap-4 sm:grid-cols-3">
          <BaseSelect v-model="category" :label="t('notifications.center.categoryLabel')" :options="categoryOptions" />
          <BaseSelect v-model="severity" :label="t('notifications.center.severityLabel')" :options="severityOptions" />
          <BaseSelect v-model="priority" :label="t('platform.campaigns.priorityLabel')" :options="priorityOptions" />
        </div>

        <BaseInput
          v-model="actionUrl"
          :label="t('platform.campaigns.field.actionUrl')"
          placeholder="/platform"
          :hint="t('platform.campaigns.field.actionUrlHint')"
        />

        <fieldset>
          <legend class="text-sm font-medium text-ink">{{ t('platform.campaigns.field.channels') }}</legend>
          <div class="mt-2 flex flex-wrap gap-4">
            <BaseCheckbox
              v-for="channel in CHANNELS"
              :key="channel"
              :label="tDynamic('platform.campaigns.channel', channel)"
              :model-value="isChannelSelected(channel)"
              @update:model-value="toggleChannel(channel, $event)"
            />
          </div>
        </fieldset>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect v-model="audienceType" :label="t('platform.campaigns.audienceLabel')" :options="audienceOptions" />
          <div class="flex items-end">
            <BaseButton size="sm" variant="secondary" @click="refreshAudienceCount">
              {{ t('platform.campaigns.countAudience') }}
            </BaseButton>
            <span v-if="audienceCount !== null" class="ms-3 text-small text-muted">
              {{ t('platform.campaigns.audienceCount', { count: audienceCount }) }}
            </span>
          </div>
        </div>

        <BaseInput
          v-if="audienceType === 'tenants'"
          v-model="tenantIds"
          :label="t('platform.campaigns.field.tenantIds')"
          :hint="t('platform.campaigns.field.idsHint')"
        />

        <BaseInput
          v-if="audienceType === 'users'"
          v-model="userIds"
          :label="t('platform.campaigns.field.userIds')"
          :hint="t('platform.campaigns.field.idsHint')"
        />

        <BaseInput
          v-model="excludeIds"
          :label="t('platform.campaigns.field.excludeIds')"
          :hint="t('platform.campaigns.field.idsHint')"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="scheduledAt" type="date" :label="t('platform.campaigns.field.schedule')" />
          <div class="flex items-end">
            <BaseSwitch v-model="isMarketing" :label="t('platform.campaigns.field.marketing')" :hint="t('platform.campaigns.field.marketingHint')" />
          </div>
        </div>

        <div class="flex flex-wrap justify-between gap-3 border-t border-line pt-4">
          <BaseButton variant="secondary" :icon="Eye" @click="runPreview">
            {{ t('platform.campaigns.preview') }}
          </BaseButton>
          <div class="flex gap-2">
            <BaseButton variant="ghost" @click="formOpen = false">{{ t('action.cancel') }}</BaseButton>
            <BaseButton :loading="saving" @click="save">{{ t('action.save') }}</BaseButton>
          </div>
        </div>
      </div>
    </BaseModal>

    <!-- preview -->
    <BaseModal :open="previewOpen" :title="t('platform.campaigns.preview')" @close="previewOpen = false">
      <div class="space-y-2 rounded-lg border border-line bg-surface-2 p-4">
        <p class="text-sm font-semibold text-ink">{{ previewTitle }}</p>
        <p class="text-small text-muted">{{ previewBody }}</p>
      </div>
    </BaseModal>

    <!-- confirm lifecycle action -->
    <BaseModal :open="pending !== null" :title="pendingCopy.title" @close="pending = null">
      <p class="text-small text-muted">{{ pendingCopy.body }}</p>
      <div class="mt-5 flex justify-end gap-2">
        <BaseButton variant="ghost" @click="pending = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="pendingBusy" @click="runPending">{{ pendingCopy.confirm }}</BaseButton>
      </div>
    </BaseModal>

    <!-- schedule -->
    <BaseModal
      :open="scheduleTarget !== null"
      :title="t('platform.campaigns.schedule')"
      @close="scheduleTarget = null"
    >
      <BaseInput v-model="scheduleValue" type="date" :label="t('platform.campaigns.field.schedule')" />
      <div class="mt-5 flex justify-end gap-2">
        <BaseButton variant="ghost" @click="scheduleTarget = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="scheduleBusy" @click="saveSchedule">{{ t('platform.campaigns.schedule') }}</BaseButton>
      </div>
    </BaseModal>

    <!-- delivery report -->
    <BaseModal
      :open="statsTarget !== null"
      :title="t('platform.campaigns.report')"
      size="lg"
      @close="statsTarget = null"
    >
      <div v-if="statsLoading" class="grid place-items-center py-16">
        <span class="size-8 animate-spin rounded-full border-2 border-line border-t-brand-700" />
      </div>

      <div v-else-if="stats" class="space-y-4">
        <dl class="grid grid-cols-2 gap-3 text-caption text-muted sm:grid-cols-5">
          <div>
            <dt>{{ t('platform.campaigns.recipients') }}</dt>
            <dd class="text-h4 font-semibold text-ink">{{ stats.counts.total }}</dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.queued') }}</dt>
            <dd class="text-h4 font-semibold text-ink">{{ stats.counts.queued }}</dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.sent') }}</dt>
            <dd class="text-h4 font-semibold text-success-ink">{{ stats.counts.sent }}</dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.failed') }}</dt>
            <dd class="text-h4 font-semibold text-danger-ink">{{ stats.counts.failed }}</dd>
          </div>
          <div>
            <dt>{{ t('platform.campaigns.skipped') }}</dt>
            <dd class="text-h4 font-semibold text-ink">{{ stats.counts.skipped }}</dd>
          </div>
        </dl>

        <div>
          <h3 class="text-sm font-semibold text-ink">{{ t('platform.campaigns.failures') }}</h3>
          <p v-if="stats.recent_failures.length === 0" class="mt-1 text-small text-muted">
            {{ t('platform.campaigns.noFailures') }}
          </p>
          <ul v-else class="mt-2 divide-y divide-line rounded-lg border border-line">
            <li
              v-for="failure in stats.recent_failures"
              :key="failure.id"
              class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-small"
            >
              <span class="font-medium text-ink">{{ failure.name ?? failure.user_id }}</span>
              <span class="text-danger-ink">{{ failure.error }}</span>
            </li>
          </ul>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
