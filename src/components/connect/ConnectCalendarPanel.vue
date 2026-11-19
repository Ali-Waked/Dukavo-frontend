<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertTriangle,
  Calendar,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import { formatDateTime } from '@/utils/format'
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  resolveCalendarConflict,
  syncCalendar,
  updateCalendarEvent,
} from '@/services/connectService'
import type {
  ConnectCalendarEvent,
  ConnectCalendarResponse,
  ConnectCalendarSyncState,
  ConnectEntitlement,
} from '@/types/connect'

/**
 * Google Calendar events for one workspace.
 *
 * The list is Dukavo's synchronized copy, never a live Google response: that is
 * why every row carries its own `sync_state` and why a manual sync is an
 * explicit action. A change made in Google appears on the next scheduled or
 * manual sync; nothing here claims real-time delivery.
 *
 * A failed push keeps the merchant's event as `pending_push`, a genuine
 * two-sided edit becomes `conflict` and needs an explicit choice, and a plan
 * that removes write access hides the write actions while leaving the copy
 * readable.
 */
const props = withDefaults(
  defineProps<{
    connectionId?: number | null
    canManage?: boolean
  }>(),
  { connectionId: null, canManage: false },
)

const emit = defineEmits<{ changed: [] }>()

const { t, locale } = useI18n()
const toast = useToast()

const arabic = computed(() => locale.value === 'ar')

const loading = ref(true)
const loadError = ref<string | null>(null)
const payload = ref<ConnectCalendarResponse | null>(null)
const syncing = ref(false)

const events = computed(() => payload.value?.events ?? [])
const status = computed(() => payload.value?.status ?? null)
const entitlement = computed<ConnectEntitlement | null>(() => payload.value?.entitlement ?? null)

const providerAllowed = computed(
  () => entitlement.value === null || entitlement.value.provider_allowed !== false,
)

const canWrite = computed(
  () =>
    props.canManage &&
    providerAllowed.value &&
    status.value?.push_enabled === true &&
    status.value?.connected === true,
)

const canSync = computed(() => props.canManage && status.value?.connected === true)

const hasAttention = computed(
  () => (status.value?.conflicts ?? 0) > 0 || (status.value?.failed ?? 0) > 0,
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function syncTone(state: ConnectCalendarSyncState | string): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
  switch (state) {
    case 'synced':
      return 'success'
    case 'pending_push':
      return 'info'
    case 'conflict':
      return 'warning'
    case 'failed':
      return 'danger'
    default:
      return 'neutral'
  }
}

function syncLabel(event: ConnectCalendarEvent): string {
  return arabic.value ? event.sync_state_label_ar : event.sync_state_label
}

function when(event: ConnectCalendarEvent): string {
  if (!event.starts_at) return '—'
  if (event.all_day) return formatDateTime(event.starts_at).split(',')[0] ?? '—'

  return event.ends_at
    ? `${formatDateTime(event.starts_at)} – ${formatDateTime(event.ends_at)}`
    : formatDateTime(event.starts_at)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    payload.value = await fetchCalendarEvents(props.connectionId)
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function runSync(): Promise<void> {
  if (!canSync.value || syncing.value) return
  syncing.value = true

  try {
    const result = await syncCalendar(props.connectionId)
    payload.value = await fetchCalendarEvents(props.connectionId)

    if (result.status === 'ok') {
      toast.success(t('connect.calendar.syncSuccess', {
        pulled: result.pulled,
        pushed: result.pushed,
      }))
    } else {
      toast.warning(result.message || t('connect.calendar.syncPartial'))
    }

    emit('changed')
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    syncing.value = false
  }
}

async function resolve(event: ConnectCalendarEvent, strategy: 'keep_local' | 'use_remote'): Promise<void> {
  if (!canWrite.value) return
  busyId.value = event.id

  try {
    await resolveCalendarConflict(event.id, strategy)
    payload.value = await fetchCalendarEvents(props.connectionId)
    toast.success(t('connect.calendar.conflictResolved'))
    emit('changed')
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    busyId.value = null
  }
}

/* ----------------------------------------------------------------- form */

const formOpen = ref(false)
const editing = ref<ConnectCalendarEvent | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string[]>>({})
const busyId = ref<number | null>(null)

const form = reactive({
  title: '',
  starts_at: '',
  ends_at: '',
  location: '',
  description: '',
  all_day: false,
})

function toLocalInput(iso: string | null): string {
  if (!iso) return ''

  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const pad = (value: number): string => String(value).padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIso(value: string, allDay: boolean): string | null {
  if (value === '') return null
  if (allDay) return `${value.slice(0, 10)}T00:00:00Z`

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function resetForm(): void {
  form.title = ''
  form.starts_at = ''
  form.ends_at = ''
  form.location = ''
  form.description = ''
  form.all_day = false
  formError.value = null
  fieldErrors.value = {}
}

function openCreate(): void {
  if (!canWrite.value) return
  editing.value = null
  resetForm()
  formOpen.value = true
}

function openEdit(event: ConnectCalendarEvent): void {
  if (!canWrite.value || !event.editable || event.conflict) return

  editing.value = event
  resetForm()
  form.title = event.title
  form.starts_at = toLocalInput(event.starts_at)
  form.ends_at = toLocalInput(event.ends_at)
  form.location = event.location ?? ''
  form.description = event.description ?? ''
  form.all_day = event.all_day
  formOpen.value = true
}

async function submit(): Promise<void> {
  if (saving.value) return

  formError.value = null
  fieldErrors.value = {}

  const startsAt = toIso(form.starts_at, form.all_day)
  const endsAt = toIso(form.ends_at, form.all_day)

  if (form.title.trim() === '') {
    fieldErrors.value = { title: [t('connect.calendar.titleRequired')] }
    return
  }

  if (startsAt === null) {
    fieldErrors.value = { starts_at: [t('connect.calendar.startRequired')] }
    return
  }

  const body = {
    connection_id: props.connectionId,
    title: form.title.trim(),
    location: form.location.trim() === '' ? null : form.location.trim(),
    description: form.description.trim() === '' ? null : form.description.trim(),
    all_day: form.all_day,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    starts_at: startsAt,
    ends_at: endsAt,
  }

  saving.value = true

  try {
    if (editing.value) {
      await updateCalendarEvent(editing.value.id, body)
    } else {
      await createCalendarEvent(body)
    }

    formOpen.value = false
    payload.value = await fetchCalendarEvents(props.connectionId)
    toast.success(editing.value ? t('connect.calendar.updated') : t('connect.calendar.created'))
    emit('changed')
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      fieldErrors.value = caught.fields ?? {}
      formError.value = caught.message
    } else {
      formError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* ---------------------------------------------------------------- delete */

const pendingDelete = ref<ConnectCalendarEvent | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const event = pendingDelete.value
  if (!event || deleting.value) return

  deleting.value = true

  try {
    await deleteCalendarEvent(event.id)
    pendingDelete.value = null
    payload.value = await fetchCalendarEvents(props.connectionId)
    toast.success(t('connect.calendar.deleted'))
    emit('changed')
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    deleting.value = false
  }
}

onMounted(load)
watch(() => props.connectionId, load)
</script>

<template>
  <div class="space-y-4">
    <BaseAlert v-if="loadError" tone="danger" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton block height="h-24" />
      <BaseSkeleton block height="h-40" />
    </div>

    <template v-else>
      <BaseAlert
        v-if="entitlement && !providerAllowed"
        tone="warning"
        :title="t('connect.calendar.planTitle')"
      >
        {{ arabic ? entitlement.upgrade.message_ar : entitlement.upgrade.message_en }}
      </BaseAlert>

      <BaseAlert
        v-else-if="status && !status.push_enabled"
        tone="info"
        :title="t('connect.calendar.readOnlyTitle')"
      >
        {{ t('connect.calendar.readOnlyBody') }}
      </BaseAlert>

      <section class="surface p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.calendar.title') }}</h2>
            <p class="mt-1 max-w-2xl text-sm text-muted">{{ t('connect.calendar.subtitle') }}</p>
          </div>
          <BaseButton
            v-if="canSync"
            variant="secondary"
            size="sm"
            :icon="RefreshCw"
            :loading="syncing"
            @click="runSync"
          >
            {{ t('connect.calendar.syncNow') }}
          </BaseButton>
        </div>

        <div v-if="status" class="mt-4 flex flex-wrap items-center gap-2">
          <BaseBadge tone="info" size="sm">
            {{ t('connect.calendar.pendingCount', { count: status.pending }) }}
          </BaseBadge>
          <BaseBadge :tone="status.conflicts > 0 ? 'warning' : 'neutral'" size="sm">
            {{ t('connect.calendar.conflictCount', { count: status.conflicts }) }}
          </BaseBadge>
          <BaseBadge :tone="status.failed > 0 ? 'danger' : 'neutral'" size="sm">
            {{ t('connect.calendar.failedCount', { count: status.failed }) }}
          </BaseBadge>
          <span class="text-caption text-subtle">
            {{ status.last_synced_at
              ? t('connect.calendar.lastSync', { date: formatDateTime(status.last_synced_at) })
              : t('connect.calendar.neverSynced') }}
          </span>
        </div>

        <BaseAlert v-if="hasAttention" tone="warning" class="mt-4">
          {{ t('connect.calendar.attentionBody') }}
        </BaseAlert>

        <p class="mt-4 text-caption text-muted">{{ t('connect.calendar.pollingNote') }}</p>
      </section>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('connect.calendar.eventsTitle') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('connect.calendar.eventsBody') }}</p>
        </div>
        <BaseButton v-if="canWrite" :icon="Plus" size="sm" @click="openCreate">
          {{ t('connect.calendar.addEvent') }}
        </BaseButton>
      </div>

      <BaseEmptyState
        v-if="events.length === 0"
        :icon="Calendar"
        :title="t('connect.calendar.emptyTitle')"
        :description="t('connect.calendar.emptyBody')"
      />

      <div v-else class="space-y-3">
        <article
          v-for="event in events"
          :key="event.id"
          class="surface p-4"
          :class="event.conflict ? 'ring-1 ring-warning/40' : ''"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <p class="text-sm font-semibold text-ink">{{ event.title }}</p>
                <BaseBadge :tone="syncTone(event.sync_state)" size="sm" dot>
                  {{ syncLabel(event) }}
                </BaseBadge>
                <BaseBadge v-if="event.origin === 'google'" tone="neutral" size="sm">
                  {{ t('connect.calendar.fromGoogle') }}
                </BaseBadge>
                <BaseBadge v-if="event.recurring" tone="neutral" size="sm">
                  {{ t('connect.calendar.recurring') }}
                </BaseBadge>
                <BaseBadge v-if="event.status === 'cancelled'" tone="danger" size="sm">
                  {{ t('connect.calendar.cancelled') }}
                </BaseBadge>
              </div>

              <p class="mt-1.5 text-sm text-muted">{{ when(event) }}</p>
              <p v-if="event.location" class="mt-0.5 text-caption text-subtle">{{ event.location }}</p>
              <p v-if="event.description" class="mt-1 line-clamp-2 text-caption text-muted">
                {{ event.description }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <template v-if="event.conflict && canWrite">
                <BaseButton size="sm" :loading="busyId === event.id" @click="resolve(event, 'keep_local')">
                  {{ t('connect.calendar.keepMine') }}
                </BaseButton>
                <BaseButton
                  variant="secondary"
                  size="sm"
                  :disabled="busyId === event.id"
                  @click="resolve(event, 'use_remote')"
                >
                  {{ t('connect.calendar.useGoogle') }}
                </BaseButton>
              </template>
              <template v-else-if="canWrite && event.editable">
                <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="openEdit(event)">
                  {{ t('connect.edit') }}
                </BaseButton>
                <BaseButton variant="ghost" size="sm" :icon="Trash2" @click="pendingDelete = event">
                  {{ t('connect.delete') }}
                </BaseButton>
              </template>
            </div>
          </div>

          <p
            v-if="event.error_message"
            class="mt-3 flex items-start gap-2 rounded-lg border border-line bg-surface-2 p-2.5 text-caption text-muted"
          >
            <AlertTriangle class="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
            {{ event.error_message }}
          </p>
        </article>
      </div>
    </template>

    <!-- Create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editing ? t('connect.calendar.editTitle') : t('connect.calendar.createTitle')"
      :description="t('connect.calendar.formBody')"
      size="lg"
      @close="formOpen = false"
    >
      <form class="space-y-4" @submit.prevent="submit">
        <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>

        <BaseInput
          v-model="form.title"
          :label="t('connect.calendar.eventTitle')"
          required
          :error="fieldErrors.title?.[0]"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <label for="calendar-starts-at" class="block text-sm font-medium text-ink">
              {{ t('connect.calendar.startsAt') }}
              <span class="text-danger" aria-hidden="true">*</span>
            </label>
            <input
              id="calendar-starts-at"
              v-model="form.starts_at"
              type="datetime-local"
              required
              :aria-invalid="fieldErrors.starts_at ? 'true' : undefined"
              class="block w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-ring"
            />
            <p v-if="fieldErrors.starts_at?.[0]" class="text-small text-danger-ink" role="alert">
              {{ fieldErrors.starts_at[0] }}
            </p>
          </div>

          <div class="space-y-1.5">
            <label for="calendar-ends-at" class="block text-sm font-medium text-ink">
              {{ t('connect.calendar.endsAt') }}
            </label>
            <input
              id="calendar-ends-at"
              v-model="form.ends_at"
              type="datetime-local"
              class="block w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-ring"
            />
          </div>
        </div>

        <BaseSwitch
          v-model="form.all_day"
          :label="t('connect.calendar.allDay')"
          :hint="t('connect.calendar.allDayHint')"
        />

        <BaseInput
          v-model="form.location"
          :label="t('connect.calendar.location')"
          :error="fieldErrors.location?.[0]"
        />

        <div class="space-y-1.5">
          <label for="calendar-description" class="block text-sm font-medium text-ink">
            {{ t('connect.calendar.description') }}
          </label>
          <textarea
            id="calendar-description"
            v-model="form.description"
            rows="3"
            class="block w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-ring"
          />
        </div>
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="formOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="submit">
          {{ editing ? t('action.save') : t('connect.calendar.addEvent') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Delete -->
    <BaseModal
      :open="pendingDelete !== null"
      :title="t('connect.calendar.deleteTitle')"
      :description="t('connect.calendar.deleteBody')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-sm font-medium text-ink">{{ pendingDelete?.title }}</p>
      <template #footer>
        <BaseButton variant="ghost" @click="pendingDelete = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="confirmDelete">
          {{ t('connect.delete') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
