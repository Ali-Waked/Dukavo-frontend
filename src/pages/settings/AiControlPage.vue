<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  Bot,
  Clock3,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
} from '@/components/icons'
import type { SelectOption } from '@/components/ui/selectTypes'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import TimezoneSelect from '@/components/ui/TimezoneSelect.vue'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { fetchTimezones } from '@/services/profileService'
import {
  fetchAiControl,
  fetchAiControlApprovals,
  updateAiControl,
  type AiControlScope,
} from '@/services/aiControlService'
import { fetchStores } from '@/services/storeService'
import type {
  AiCapabilityAccess,
  AiCapabilityDescriptor,
  AiCapabilityKey,
  AiControlApprovalPreferences,
  AiControlApprovals,
  AiControlConfiguration,
  AiControlDay,
  AiControlDayKey,
  AiControlException,
  AiControlMode,
  AiControlOption,
  AiControlStatus,
  AiControlUpdatePayload,
  AiWindowPolicy,
} from '@/types/ai'
import type { Store } from '@/types/catalogue'
import type { TimezoneOption } from '@/types/profile'

/**
 * The merchant's AI Control Center.
 *
 * This page is a configuration editor, not a second policy engine. The server
 * returns both the effective configuration and a live evaluation; every label
 * and decision shown here comes from that payload. Saving sends a narrow patch
 * which the backend validates and enforces centrally on all execution paths.
 */

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_settings.manage'))
// The approvals endpoint intentionally requires both slugs; do not call it
// with a narrower role and do not pretend the section exists for that role.
const canViewApprovals = computed(() => auth.can('ai_settings.view') && auth.can('ai_sales.view'))

const DAYS: AiControlDayKey[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]
const CHANNELS: AiControlApprovalPreferences['channels'] = ['in_app', 'email', 'push']
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function blankDays(): Record<AiControlDayKey, AiControlDay> {
  const days = {} as Record<AiControlDayKey, AiControlDay>
  for (const day of DAYS) {
    days[day] = { enabled: false, intervals: [] }
  }
  return days
}

interface FormState {
  mode: AiControlMode
  capabilities: Record<string, AiCapabilityAccess>
  working_hours_policy: AiWindowPolicy
  outside_hours_policy: AiWindowPolicy
  closed_day_policy: AiWindowPolicy
  schedule: {
    timezone: string
    days: Record<AiControlDayKey, AiControlDay>
    exceptions: AiControlException[]
  }
  approval_preferences: AiControlApprovalPreferences
}

function blankForm(): FormState {
  return {
    mode: 'fully_automated',
    capabilities: {},
    working_hours_policy: 'automatic',
    outside_hours_policy: 'automatic',
    closed_day_policy: 'disabled',
    schedule: { timezone: '', days: blankDays(), exceptions: [] },
    approval_preferences: { actions: [], approver_ids: [], channels: ['in_app'], reminders_enabled: false },
  }
}

const stores = ref<Store[]>([])
const storeId = ref('')
const scope = ref<AiControlScope>('store')
const timezones = ref<TimezoneOption[]>([])
const status = ref<AiControlStatus | null>(null)
const approvals = ref<AiControlApprovals | null>(null)
const form = reactive<FormState>(blankForm())

const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const fieldErrors = ref<Record<string, string>>({})

const configuration = computed<AiControlConfiguration | null>(() => status.value?.configuration ?? null)

function cloneDays(days: AiControlConfiguration['schedule']['days']): Record<AiControlDayKey, AiControlDay> {
  return Object.fromEntries(
    DAYS.map((day) => {
      const source = days[day] ?? { enabled: false, intervals: [] }
      return [
        day,
        {
          enabled: source.enabled,
          intervals: source.intervals.map((interval) => ({ ...interval })),
        },
      ]
    }),
  ) as Record<AiControlDayKey, AiControlDay>
}

function applyStatus(next: AiControlStatus): void {
  status.value = next
  const config = next.configuration

  form.mode = config.mode
  form.capabilities = Object.fromEntries(
    [...config.capabilities, ...config.other_actions].map((item) => [item.key, item.access]),
  )
  form.working_hours_policy = config.working_hours_policy
  form.outside_hours_policy = config.outside_hours_policy
  form.closed_day_policy = config.closed_day_policy
  form.schedule = {
    timezone: config.schedule.timezone ?? '',
    days: cloneDays(config.schedule.days),
    exceptions: config.schedule.exceptions.map((exception) => ({
      ...exception,
      intervals: (exception.intervals ?? []).map((interval) => ({ ...interval })),
    })),
  }
  form.approval_preferences = {
    actions: [...config.approval_preferences.actions],
    approver_ids: [...config.approval_preferences.approver_ids],
    channels: [...config.approval_preferences.channels],
    reminders_enabled: config.approval_preferences.reminders_enabled,
  }
}

const modeOptions = computed<SelectOption[]>(() =>
  (configuration.value?.options.modes ?? []).map((option) => ({
    value: option.value,
    label: optionLabel(option),
  })),
)
const accessOptions = computed<SelectOption[]>(() =>
  (configuration.value?.options.capability_access ?? [
    { value: 'automatic', label_key: 'aiControl.access.automatic' },
    { value: 'approval', label_key: 'aiControl.access.approval' },
    { value: 'off', label_key: 'aiControl.access.off' },
  ]).map((option) => ({ value: option.value, label: optionLabel(option) })),
)
const windowOptions = computed<SelectOption[]>(() =>
  (configuration.value?.options.window_policies ?? []).map((option) => ({
    value: option.value,
    label: optionLabel(option),
  })),
)
const scopeOptions = computed<SelectOption[]>(() => [
  { value: 'store', label: t('aiControl.scope.store') },
  { value: 'tenant', label: t('aiControl.scope.tenant') },
])
const exceptionKindOptions = computed<SelectOption[]>(() => [
  { value: 'closed', label: t('aiControl.exception.closed') },
  { value: 'override', label: t('aiControl.exception.override') },
])
const capabilities = computed<AiCapabilityDescriptor[]>(() => configuration.value?.capabilities ?? [])
const otherActions = computed<AiCapabilityDescriptor[]>(() => configuration.value?.other_actions ?? [])
const approvalActionOptions = computed(() => [...capabilities.value, ...otherActions.value])

/** Server keys already carry a namespace; translate their final segment. */
function optionLabel(option: AiControlOption): string {
  const parts = option.label_key.split('.')
  return tDynamic(parts.slice(0, -1).join('.'), option.value)
}

function messageFor(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }

  return t('error.title')
}

const summaryRows = computed(() => {
  if (!status.value) return []
  return [
    { key: 'workingHours', label: t('aiControl.summary.workingHours'), row: status.value.summary.working_hours },
    { key: 'outsideHours', label: t('aiControl.summary.outsideHours'), row: status.value.summary.outside_hours },
    { key: 'closedDays', label: t('aiControl.summary.closedDays'), row: status.value.summary.closed_days },
  ]
})

function fieldError(key: string): string | undefined {
  return fieldErrors.value[key]
}

function validate(): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const day of DAYS) {
    form.schedule.days[day].intervals.forEach((interval, index) => {
      if (!TIME_PATTERN.test(interval.start)) {
        errors[`days.${day}.${index}.start`] = t('aiControl.validation.time')
      }
      if (!TIME_PATTERN.test(interval.end)) {
        errors[`days.${day}.${index}.end`] = t('aiControl.validation.time')
      }
    })
  }

  form.schedule.exceptions.forEach((exception, index) => {
    if (!DATE_PATTERN.test(exception.date)) {
      errors[`exceptions.${index}.date`] = t('aiControl.validation.date')
    }
    if (exception.kind === 'override') {
      (exception.intervals ?? []).forEach((interval, intervalIndex) => {
        if (!TIME_PATTERN.test(interval.start)) {
          errors[`exceptions.${index}.${intervalIndex}.start`] = t('aiControl.validation.time')
        }
        if (!TIME_PATTERN.test(interval.end)) {
          errors[`exceptions.${index}.${intervalIndex}.end`] = t('aiControl.validation.time')
        }
      })
    }
  })

  return errors
}

function addInterval(day: AiControlDayKey): void {
  form.schedule.days[day].intervals.push({ start: '09:00', end: '17:00' })
}

function removeInterval(day: AiControlDayKey, index: number): void {
  form.schedule.days[day].intervals.splice(index, 1)
  fieldErrors.value = {}
}

function addException(): void {
  form.schedule.exceptions.push({
    date: '',
    kind: 'closed',
    label: '',
    intervals: [{ start: '09:00', end: '17:00' }],
    policy: 'automatic',
  })
}

function removeException(index: number): void {
  form.schedule.exceptions.splice(index, 1)
  fieldErrors.value = {}
}

function toggleAction(key: AiCapabilityKey, checked: boolean): void {
  const actions = form.approval_preferences.actions
  const index = actions.indexOf(key)
  if (checked && index === -1) actions.push(key)
  if (!checked && index !== -1) actions.splice(index, 1)
}

function toggleChannel(channel: AiControlApprovalPreferences['channels'][number], checked: boolean): void {
  const channels = form.approval_preferences.channels
  const index = channels.indexOf(channel)
  if (checked && index === -1) channels.push(channel)
  if (!checked && index !== -1) channels.splice(index, 1)
}

async function loadApprovals(): Promise<void> {
  if (!canViewApprovals.value || storeId.value === '') {
    approvals.value = null
    return
  }

  try {
    approvals.value = await fetchAiControlApprovals(Number(storeId.value))
  } catch {
    // The control policy is the primary payload; an approvals read failure
    // must not blank the whole screen.
    approvals.value = null
  }
}

async function load(): Promise<void> {
  if (storeId.value === '') return

  loading.value = true
  error.value = null

  try {
    applyStatus(await fetchAiControl(Number(storeId.value), scope.value))
    await loadApprovals()
  } catch (caught) {
    status.value = null
    error.value = messageFor(caught)
  } finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  if (!canManage.value || !status.value || saving.value) return

  fieldErrors.value = validate()
  if (Object.keys(fieldErrors.value).length > 0) return

  saving.value = true
  error.value = null

  const payload: AiControlUpdatePayload = {
    mode: form.mode,
    working_hours_policy: form.working_hours_policy,
    outside_hours_policy: form.outside_hours_policy,
    closed_day_policy: form.closed_day_policy,
    capabilities: form.capabilities as Partial<Record<AiCapabilityKey, AiCapabilityAccess>>,
    schedule: {
      timezone: form.schedule.timezone || null,
      days: Object.fromEntries(
        DAYS.map((day) => [
          day,
          {
            enabled: form.schedule.days[day].enabled,
            intervals: form.schedule.days[day].intervals.map((interval) => ({ ...interval })),
          },
        ]),
      ),
      exceptions: form.schedule.exceptions.map((exception) => ({
        date: exception.date,
        kind: exception.kind,
        label: exception.label,
        ...(exception.kind === 'override'
          ? {
              intervals: (exception.intervals ?? []).map((interval) => ({ ...interval })),
              policy: exception.policy ?? 'automatic',
            }
          : {}),
      })),
    },
    approval_preferences: {
      actions: [...form.approval_preferences.actions],
      approver_ids: [...form.approval_preferences.approver_ids],
      channels: [...form.approval_preferences.channels],
      reminders_enabled: form.approval_preferences.reminders_enabled,
    },
  }

  try {
    applyStatus(await updateAiControl(Number(storeId.value), payload, scope.value))
    toast.success(t('aiControl.saved'))
    await loadApprovals()
  } catch (caught) {
    error.value = messageFor(caught)
  } finally {
    saving.value = false
  }
}

watch([storeId, scope], () => {
  void load()
})

onMounted(async () => {
  try {
    stores.value = await fetchStores()
    storeId.value = stores.value[0] ? String(stores.value[0].id) : ''
  } catch (caught) {
    error.value = messageFor(caught)
  }

  try {
    timezones.value = (await fetchTimezones()).timezones
  } catch {
    // The policy still works; the timezone picker simply has no catalogue.
    timezones.value = []
  }

  await load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('aiControl.title')" :description="t('aiControl.subtitle')">
      <template #actions>
        <BaseSelect
          v-if="stores.length > 0"
          v-model="storeId"
          :options="stores.map((item) => ({ value: String(item.id), label: item.name }))"
          :aria-label="t('aiControl.store')"
          class="w-48"
        />
        <BaseSelect
          v-if="storeId !== ''"
          v-model="scope"
          :options="scopeOptions"
          :aria-label="t('aiControl.scope')"
          class="w-56"
        />
        <BaseButton
          v-if="status"
          :icon="Save"
          :loading="saving"
          :disabled="!canManage || saving"
          @click="save"
        >
          {{ t('action.saveChanges') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton
          v-if="storeId !== ''"
          size="sm"
          variant="secondary"
          :icon="RefreshCw"
          @click="load"
        >
          {{ t('aiControl.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <BaseAlert v-if="status && !canManage" tone="info">
      {{ t('aiControl.readOnly') }}
    </BaseAlert>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton height="h-32" block />
      <BaseSkeleton height="h-48" block />
    </div>

    <BaseEmptyState
      v-else-if="stores.length === 0"
      :icon="Bot"
      :title="t('aiControl.title')"
      :description="t('aiControl.noStores')"
    />

    <template v-else-if="status">
      <BaseAlert v-if="!status.available" tone="warning" :title="t('aiControl.status.unavailable')">
        {{ t('aiControl.status.unavailable.body') }}
      </BaseAlert>

      <!-- Live status: the server's own answer, not a local interpretation. -->
      <section class="surface p-5" :aria-label="t('aiControl.status.title')">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('aiControl.status.title') }}</h2>
            <p class="mt-1 text-small text-muted">
              {{ tDynamic('aiControl.scopeBadge', status.configuration.scope) }} · {{ status.configuration.store.name }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <BaseBadge :tone="status.available ? 'success' : 'warning'" dot size="sm">
              {{ t(status.available ? 'aiControl.status.available' : 'aiControl.status.unavailable') }}
            </BaseBadge>
            <BaseBadge :tone="status.current_decision === 'deny' ? 'warning' : 'brand'" dot>
              {{ tDynamic('aiControl.status', status.status_key.replace('aiControl.status.', '')) }}
            </BaseBadge>
          </div>
        </div>

        <dl class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('aiControl.currentWindow') }}
            </dt>
            <dd class="mt-1 text-sm text-ink">{{ tDynamic('aiControl.window', status.window.type) }}</dd>
            <dd class="mt-0.5 text-caption text-muted">
              {{ tDynamic('aiControl.reason', status.window.reason) }}
            </dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('aiControl.localTime') }}
            </dt>
            <dd class="mt-1 text-sm text-ink" dir="ltr">{{ status.window.local_time }} {{ status.window.timezone }}</dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('aiControl.communication') }}
            </dt>
            <dd class="mt-1">
              <BaseBadge size="sm">{{ tDynamic('aiControl.decision', status.current_decision) }}</BaseBadge>
            </dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('aiControl.orders') }}
            </dt>
            <dd class="mt-1">
              <BaseBadge size="sm">{{ tDynamic('aiControl.decision', status.order_decision) }}</BaseBadge>
            </dd>
          </div>
        </dl>

        <h3 class="mt-5 text-sm font-semibold text-ink">{{ t('aiControl.summary.title') }}</h3>
        <div class="mt-2 grid gap-3 md:grid-cols-3">
          <div v-for="row in summaryRows" :key="row.key" class="rounded-lg border border-line bg-surface-2 p-3">
            <p class="text-caption font-medium text-muted">{{ row.label }}</p>
            <p class="mt-1 text-sm font-medium text-ink">
              {{ tDynamic('aiControl.summary', row.row.key.replace('aiControl.summary.', '')) }}
            </p>
          </div>
        </div>
      </section>

      <!-- Operating mode -->
      <section class="surface p-5" :aria-label="t('aiControl.mode.title')">
        <div class="flex items-center gap-2">
          <Sparkles class="size-4 text-muted" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('aiControl.mode.title') }}</h2>
        </div>
        <p class="mt-1 text-small text-muted">{{ t('aiControl.mode.help') }}</p>
        <div class="mt-4 grid gap-4 lg:grid-cols-2">
          <BaseSelect
            v-model="form.mode"
            :label="t('aiControl.mode.title')"
            :options="modeOptions"
            :disabled="!canManage"
          />
          <p class="self-center text-small text-muted">
            {{ tDynamic('aiControl.mode', `${form.mode}.description`) }}
          </p>
        </div>
      </section>

      <!-- Independent capability controls -->
      <section class="surface p-5" :aria-label="t('aiControl.capabilities.title')">
        <div class="flex items-center gap-2">
          <Bot class="size-4 text-muted" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('aiControl.capabilities.title') }}</h2>
        </div>
        <p class="mt-1 text-small text-muted">{{ t('aiControl.capabilities.help') }}</p>

        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <div
            v-for="capability in capabilities"
            :key="capability.key"
            class="rounded-lg border border-line bg-surface-2 p-3"
          >
            <p class="text-sm font-medium text-ink">{{ tDynamic('aiControl.capability', capability.key) }}</p>
            <p class="mt-0.5 text-small text-muted">
              {{ tDynamic('aiControl.capability', `${capability.key}.description`) }}
            </p>
            <BaseSelect
              v-model="form.capabilities[capability.key]"
              :label="tDynamic('aiControl.access', form.capabilities[capability.key] ?? capability.default_access)"
              :options="accessOptions"
              :disabled="!canManage"
              class="mt-3"
            />
          </div>
        </div>

        <h3 class="mt-5 text-sm font-semibold text-ink">{{ t('aiControl.capabilities.other') }}</h3>
        <p class="mt-0.5 text-small text-muted">{{ t('aiControl.capabilities.otherHelp') }}</p>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <div
            v-for="capability in otherActions"
            :key="capability.key"
            class="rounded-lg border border-line bg-surface-2 p-3"
          >
            <p class="text-sm font-medium text-ink">{{ tDynamic('aiControl.capability', capability.key) }}</p>
            <p class="mt-0.5 text-small text-muted">
              {{ tDynamic('aiControl.capability', `${capability.key}.description`) }}
            </p>
            <BaseSelect
              v-model="form.capabilities[capability.key]"
              :label="tDynamic('aiControl.access', form.capabilities[capability.key] ?? capability.default_access)"
              :options="accessOptions"
              :disabled="!canManage"
              class="mt-3"
            />
          </div>
        </div>
      </section>

      <!-- Weekly schedule -->
      <section class="surface p-5" :aria-label="t('aiControl.schedule.title')">
        <div class="flex items-center gap-2">
          <Clock3 class="size-4 text-muted" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('aiControl.schedule.title') }}</h2>
        </div>
        <p class="mt-1 text-small text-muted">{{ t('aiControl.schedule.help') }}</p>

        <div class="mt-4 max-w-sm">
          <TimezoneSelect
            :model-value="form.schedule.timezone || null"
            :timezones="timezones"
            :label="t('aiControl.schedule.timezone')"
            :hint="t('aiControl.schedule.timezoneHint')"
            :disabled="!canManage"
            @update:model-value="form.schedule.timezone = $event"
          />
        </div>

        <div class="mt-5 space-y-3">
          <div v-for="day in DAYS" :key="day" class="rounded-lg border border-line p-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <p class="text-sm font-medium text-ink">{{ tDynamic('aiControl.day', day) }}</p>
              <BaseSwitch
                v-model="form.schedule.days[day].enabled"
                :label="t('aiControl.schedule.enabled')"
                :disabled="!canManage"
              />
            </div>

            <div v-if="form.schedule.days[day].enabled" class="mt-3 space-y-2">
              <div
                v-for="(interval, index) in form.schedule.days[day].intervals"
                :key="index"
                class="flex flex-wrap items-start gap-2"
              >
                <BaseInput
                  v-model="interval.start"
                  type="time"
                  :aria-label="t('aiControl.schedule.intervals')"
                  :error="fieldError(`days.${day}.${index}.start`)"
                  :disabled="!canManage"
                  class="w-32"
                />
                <span class="self-center text-muted" aria-hidden="true">–</span>
                <BaseInput
                  v-model="interval.end"
                  type="time"
                  :aria-label="t('aiControl.schedule.intervals')"
                  :error="fieldError(`days.${day}.${index}.end`)"
                  :disabled="!canManage"
                  class="w-32"
                />
                <BaseButton
                  v-if="canManage"
                  size="sm"
                  variant="ghost"
                  :aria-label="t('aiControl.schedule.removeInterval')"
                  @click="removeInterval(day, index)"
                >
                  ×
                </BaseButton>
              </div>
              <BaseButton
                v-if="canManage"
                size="sm"
                variant="secondary"
                @click="addInterval(day)"
              >
                {{ t('aiControl.schedule.addInterval') }}
              </BaseButton>
            </div>
          </div>
        </div>

        <h3 class="mt-5 text-sm font-semibold text-ink">{{ t('aiControl.schedule.exceptions') }}</h3>
        <div class="mt-3 space-y-3">
          <div
            v-for="(exception, index) in form.schedule.exceptions"
            :key="index"
            class="rounded-lg border border-line bg-surface-2 p-3"
          >
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <BaseInput
                v-model="exception.date"
                type="date"
                :label="t('aiControl.schedule.exceptionDate')"
                :error="fieldError(`exceptions.${index}.date`)"
                :disabled="!canManage"
              />
              <BaseSelect
                v-model="exception.kind"
                :label="t('aiControl.schedule.exceptionKind')"
                :options="exceptionKindOptions"
                :disabled="!canManage"
              />
              <BaseInput
                v-model="exception.label"
                :label="t('aiControl.schedule.exceptionLabel')"
                :placeholder="t('aiControl.schedule.exceptionLabelPlaceholder')"
                :disabled="!canManage"
              />
              <BaseSelect
                v-if="exception.kind === 'override'"
                v-model="exception.policy"
                :label="t('aiControl.schedule.exceptionPolicy')"
                :options="windowOptions"
                :disabled="!canManage"
              />
            </div>
            <div v-if="exception.kind === 'override'" class="mt-3 space-y-2">
              <div
                v-for="(interval, intervalIndex) in exception.intervals ?? []"
                :key="intervalIndex"
                class="flex flex-wrap items-start gap-2"
              >
                <BaseInput
                  v-model="interval.start"
                  type="time"
                  :aria-label="t('aiControl.schedule.intervals')"
                  :error="fieldError(`exceptions.${index}.${intervalIndex}.start`)"
                  :disabled="!canManage"
                  class="w-32"
                />
                <span class="self-center text-muted" aria-hidden="true">–</span>
                <BaseInput
                  v-model="interval.end"
                  type="time"
                  :aria-label="t('aiControl.schedule.intervals')"
                  :error="fieldError(`exceptions.${index}.${intervalIndex}.end`)"
                  :disabled="!canManage"
                  class="w-32"
                />
              </div>
            </div>
            <BaseButton
              v-if="canManage"
              size="sm"
              variant="ghost"
              class="mt-2"
              @click="removeException(index)"
            >
              {{ t('aiControl.schedule.removeException') }}
            </BaseButton>
          </div>
          <BaseButton v-if="canManage" size="sm" variant="secondary" @click="addException">
            {{ t('aiControl.schedule.addException') }}
          </BaseButton>
        </div>
      </section>

      <!-- Window ceilings -->
      <section class="surface p-5" :aria-label="t('aiControl.policies.title')">
        <div class="flex items-center gap-2">
          <ShieldCheck class="size-4 text-muted" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('aiControl.policies.title') }}</h2>
        </div>
        <p class="mt-1 text-small text-muted">{{ t('aiControl.policies.help') }}</p>
        <div class="mt-4 grid gap-4 md:grid-cols-3">
          <BaseSelect
            v-model="form.working_hours_policy"
            :label="t('aiControl.policies.working')"
            :options="windowOptions"
            :disabled="!canManage"
          />
          <BaseSelect
            v-model="form.outside_hours_policy"
            :label="t('aiControl.policies.outside')"
            :options="windowOptions"
            :disabled="!canManage"
          />
          <BaseSelect
            v-model="form.closed_day_policy"
            :label="t('aiControl.policies.closed')"
            :options="windowOptions"
            :disabled="!canManage"
          />
        </div>
      </section>

      <!-- Approval preferences -->
      <section class="surface p-5" :aria-label="t('aiControl.approval.title')">
        <div class="flex items-center gap-2">
          <ShieldCheck class="size-4 text-muted" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('aiControl.approval.title') }}</h2>
        </div>
        <p class="mt-1 text-small text-muted">{{ t('aiControl.approval.help') }}</p>

        <div class="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <h3 class="text-sm font-medium text-ink">{{ t('aiControl.approval.actions') }}</h3>
            <BaseCheckbox
              v-for="capability in approvalActionOptions"
              :key="capability.key"
              :model-value="form.approval_preferences.actions.includes(capability.key)"
              :label="tDynamic('aiControl.capability', capability.key)"
              :disabled="!canManage"
              @update:model-value="toggleAction(capability.key, $event)"
            />
          </div>
          <div>
            <h3 class="text-sm font-medium text-ink">{{ t('aiControl.approval.channels') }}</h3>
            <BaseCheckbox
              v-for="channel in CHANNELS"
              :key="channel"
              :model-value="form.approval_preferences.channels.includes(channel)"
              :label="tDynamic('aiControl.channel', channel)"
              :disabled="!canManage"
              @update:model-value="toggleChannel(channel, $event)"
            />
            <div class="mt-3 border-t border-line pt-3">
              <BaseSwitch
                v-model="form.approval_preferences.reminders_enabled"
                :label="t('aiControl.approval.reminders')"
                :disabled="!canManage"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- Existing queues, linked rather than reimplemented -->
      <section v-if="approvals" class="surface p-5" :aria-label="t('aiControl.approvals.title')">
        <div class="flex items-center gap-2">
          <ShieldCheck class="size-4 text-muted" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('aiControl.approvals.title') }}</h2>
        </div>
        <p class="mt-1 text-small text-muted">{{ t('aiControl.approvals.help') }}</p>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <BaseButton to="/ai/sales/approvals" variant="secondary">
            {{ t('aiControl.approvals.openSales') }} ({{ approvals.counts.sales_proposals }})
          </BaseButton>
          <BaseButton to="/ai/approvals" variant="secondary">
            {{ t('aiControl.approvals.openActions') }} ({{ approvals.counts.ai_actions }})
          </BaseButton>
        </div>
      </section>
    </template>
  </div>
</template>
