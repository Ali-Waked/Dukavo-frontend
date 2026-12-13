<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import { AlertTriangle, CheckCircle2, RefreshCw, Save, Undo } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import SettingField from '@/components/platform/settings/SettingField.vue'
import IntegrationDiagnosticsPanel from '@/components/platform/settings/IntegrationDiagnosticsPanel.vue'
import AuthenticationSettingsPanel from '@/components/platform/settings/AuthenticationSettingsPanel.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { useSettingsStore } from '@/stores/settingsStore'
import {
  fetchSettingsSection,
  updateSettingsSection,
} from '@/services/settingsService'
import type { ConfigurationValue, PlatformSetting, SettingsPermissions } from '@/types/settings'

/**
 * A settings section, rendered entirely from the server's definitions.
 *
 * Nothing about a field is hard-coded here: the registry supplies its label,
 * description, type, options and where the effective value came from. That is
 * what keeps the screen honest — a key the backend does not define cannot
 * appear, and a secret can only ever render as configured-or-not.
 */

const props = defineProps<{ category: string }>()

const { t, locale, tDynamic } = useI18n()
const toast = useToast()
const store = useSettingsStore()
const route = useRoute()

const settings = ref<PlatformSetting[]>([])
const permissions = ref<SettingsPermissions>({ ...store.permissions })
const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)
const saveError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string[]>>({})
const lastSavedAt = ref<Date | null>(null)
const highlightedField = ref<string | null>(null)

const form = reactive<Record<string, ConfigurationValue>>({})
const initial = ref<Record<string, ConfigurationValue>>({})

const isArabic = computed(() => locale.value === 'ar')

const categoryMeta = computed(() => store.category(props.category))

/**
 * Sections that own a live integration get a diagnostics panel in addition to
 * their configuration fields. The panel probes only on request, so rendering
 * the section never calls a provider.
 */
const diagnosticsIntegration = computed<'push' | 'realtime' | null>(() => {
  if (props.category === 'firebase') return 'push'
  if (props.category === 'realtime') return 'realtime'

  return null
})

const title = computed(() => {
  const meta = categoryMeta.value
  if (!meta) return t('platformSettings.title')

  return isArabic.value ? meta.label_ar || meta.label : meta.label
})

const description = computed(() =>
  tDynamic('platformSettings.section', `${props.category}.description`),
)

const canEdit = computed(() => {
  if (props.category === 'security' || props.category === 'maintenance') {
    return permissions.value.security
  }

  if (props.category === 'features') {
    return permissions.value.features
  }

  return permissions.value.update
})

const groups = computed(() => {
  const grouped = new Map<string, PlatformSetting[]>()

  for (const setting of settings.value) {
    const group = setting.group || 'general'
    const list = grouped.get(group) ?? []
    list.push(setting)
    grouped.set(group, list)
  }

  return [...grouped.entries()].map(([group, items]) => ({ group, items }))
})

const dirtyFields = computed(() =>
  settings.value
    .filter((setting) => normalise(form[setting.field]) !== normalise(initial.value[setting.field]))
    .map((setting) => setting.field),
)

const hasChanges = computed(() => dirtyFields.value.length > 0)

const overrideCount = computed(
  () => settings.value.filter((setting) => setting.source === 'database').length,
)

const configuredSecrets = computed(
  () => settings.value.filter((setting) => setting.is_secret && setting.configured).length,
)

const totalSecrets = computed(
  () => settings.value.filter((setting) => setting.is_secret).length,
)

const savedAtLabel = computed(() =>
  lastSavedAt.value === null
    ? null
    : lastSavedAt.value.toLocaleTimeString(isArabic.value ? 'ar' : 'en', {
        hour: '2-digit',
        minute: '2-digit',
      }),
)

function normalise(value: ConfigurationValue | undefined): string {
  if (value === undefined || value === null) return ''
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === 'boolean') return value ? '1' : '0'

  return String(value)
}

function clone(value: ConfigurationValue): ConfigurationValue {
  return Array.isArray(value) ? [...value] : value
}

function apply(next: PlatformSetting[]): void {
  settings.value = next

  const snapshot: Record<string, ConfigurationValue> = {}

  for (const setting of next) {
    const value = clone(setting.value)
    form[setting.field] = value
    snapshot[setting.field] = clone(value)
  }

  initial.value = snapshot
}

/**
 * Focus the field a global search result pointed at.
 *
 * The fragment is a navigation instruction, not state: it is applied after the
 * section has rendered, flashes for a moment and does not alter the form.
 */
async function focusHash(): Promise<void> {
  const prefix = '#setting-'
  const hash = route.hash

  if (!hash.startsWith(prefix)) return

  const field = hash.slice(prefix.length)
  await nextTick()

  const element = document.getElementById(`setting-${field}`)
  if (!element) return

  element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  highlightedField.value = field

  window.setTimeout(() => {
    if (highlightedField.value === field) {
      highlightedField.value = null
    }
  }, 2600)
}

function errorFor(field: string): string | null {
  return fieldErrors.value[field]?.[0] ?? null
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  saveError.value = null
  fieldErrors.value = {}

  try {
    const result = await fetchSettingsSection(props.category)
    permissions.value = result.permissions
    apply(result.category.settings)
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
    void focusHash()
  }
}

function clear(field: string): void {
  form[field] = null
}

function discard(): void {
  for (const [field, value] of Object.entries(initial.value)) {
    form[field] = clone(value)
  }

  fieldErrors.value = {}
  saveError.value = null
}

function payload(): Record<string, ConfigurationValue | ''> {
  const values: Record<string, ConfigurationValue | ''> = {}

  for (const field of dirtyFields.value) {
    const setting = settings.value.find((entry) => entry.field === field)
    if (!setting) continue

    const value = form[field]

    if (value === undefined) continue

    if (setting.is_secret) {
      const raw = typeof value === 'string' ? value : ''
      if (raw === '') continue
      values[field] = raw
      continue
    }

    if (value === null || value === '') {
      values[field] = null
      continue
    }

    if (setting.type === 'integer' || setting.type === 'decimal') {
      values[field] = Number(value)
      continue
    }

    if (setting.type === 'boolean') {
      values[field] = Boolean(value)
      continue
    }

    if (setting.type === 'multi_select') {
      values[field] = Array.isArray(value) ? value : []
      continue
    }

    values[field] = value
  }

  return values
}

async function save(): Promise<void> {
  if (!hasChanges.value || saving.value) return

  // Enabling maintenance is the one change that affects every visitor. Ask
  // before writing it; the API still enforces the permission independently.
  if (props.category === 'maintenance') {
    const enabling = form['enabled'] === true && initial.value['enabled'] !== true

    if (enabling && !window.confirm(t('platformSettings.maintenance.confirmEnable'))) {
      return
    }
  }

  saving.value = true
  saveError.value = null
  fieldErrors.value = {}

  try {
    const result = await updateSettingsSection(props.category, payload())
    apply(result.settings)
    lastSavedAt.value = new Date()
    toast.success(t('platformSettings.saved'))
  } catch (caught) {
    if (caught instanceof ApiError) {
      if (caught.fields) {
        fieldErrors.value = Object.fromEntries(
          Object.entries(caught.fields).map(([key, messages]) => [
            key.replace(/^values\./, ''),
            messages,
          ]),
        )
      }

      saveError.value = caught.message || t('error.title')
    } else {
      saveError.value = t('error.title')
    }
  } finally {
    saving.value = false
  }
}

watch(
  () => props.category,
  () => {
    void load()
  },
  { immediate: true },
)

watch(
  () => route.hash,
  () => {
    void focusHash()
  },
)

function handleBeforeUnload(event: BeforeUnloadEvent): void {
  if (!hasChanges.value) return

  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
})

onBeforeRouteLeave(() => {
  if (!hasChanges.value) return true

  return window.confirm(t('platformSettings.leaveConfirm'))
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="title" :description="description">
      <template #actions>
        <BaseButton variant="ghost" :disabled="loading || saving" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
        <BaseButton :disabled="!hasChanges || saving || !canEdit" :loading="saving" @click="save">
          <Save class="size-4" aria-hidden="true" />
          {{ t('action.saveChanges') }}
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Current posture of this section, not a claim that a saved value is
         connected. Verification lives in Health and the provider tests. -->
    <div class="flex flex-wrap items-center gap-2">
      <BaseBadge :tone="overrideCount > 0 ? 'brand' : 'neutral'" size="sm">
        {{ t('platformSettings.status.overrides', { count: overrideCount }) }}
      </BaseBadge>
      <BaseBadge v-if="totalSecrets > 0" :tone="configuredSecrets > 0 ? 'success' : 'warning'" size="sm">
        {{ t('platformSettings.status.secrets', { configured: configuredSecrets, total: totalSecrets }) }}
      </BaseBadge>
      <BaseBadge :tone="canEdit ? 'info' : 'neutral'" size="sm">
        {{ canEdit ? t('platformSettings.status.editable') : t('platformSettings.readOnly') }}
      </BaseBadge>
      <BaseBadge v-if="savedAtLabel" tone="success" size="sm">
        <CheckCircle2 class="me-1 size-3" aria-hidden="true" />
        {{ t('platformSettings.status.lastSaved', { time: savedAtLabel }) }}
      </BaseBadge>
    </div>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center gap-3">
        <span>{{ loadError }}</span>
        <BaseButton size="sm" variant="secondary" @click="load">{{ t('action.retry') }}</BaseButton>
      </div>
    </BaseAlert>

    <BaseAlert v-else-if="saveError" tone="danger" :title="t('platformSettings.saveFailed')">
      {{ saveError }}
    </BaseAlert>

    <BaseAlert v-if="!loading && !canEdit" tone="info" :title="t('platformSettings.readOnlyTitle')">
      {{ t('platformSettings.readOnlyBody') }}
    </BaseAlert>

    <BaseAlert
      v-if="props.category === 'realtime'"
      tone="info"
      :title="t('platformSettings.realtime.noticeTitle')"
    >
      {{ t('platformSettings.realtime.noticeBody') }}
    </BaseAlert>

    <IntegrationDiagnosticsPanel
      v-if="diagnosticsIntegration"
      :integration="diagnosticsIntegration"
      :allow-delivery-test="diagnosticsIntegration === 'push'"
    />

    <AuthenticationSettingsPanel v-if="props.category === 'security'" />

    <div v-if="loading" class="surface divide-y divide-line">
      <div v-for="index in 5" :key="index" class="flex items-center justify-between gap-6 p-5">
        <div class="space-y-2">
          <BaseSkeleton block height="h-4" class="w-40" />
          <BaseSkeleton block height="h-3" class="w-64" />
        </div>
        <BaseSkeleton block height="h-9" class="w-56" />
      </div>
    </div>

    <template v-else>
      <BaseCard v-for="group in groups" :key="group.group" flush>
        <template #header>
          <h2 class="text-sm font-semibold tracking-wide text-ink uppercase">
            {{ tDynamic('platformSettings.group', group.group) }}
          </h2>
        </template>

        <div class="divide-y divide-line px-5">
          <div
            v-for="setting in group.items"
            :id="`setting-${setting.field}`"
            :key="setting.key"
            tabindex="-1"
            class="scroll-mt-28 rounded-lg transition-shadow duration-300"
            :class="
              highlightedField === setting.field
                ? 'ring-2 ring-brand-700 ring-offset-4 ring-offset-surface'
                : ''
            "
          >
            <SettingField
              :setting="setting"
              v-model="form[setting.field]"
              :disabled="saving || !canEdit || (setting.is_secret && !permissions.secrets)"
              :error="errorFor(setting.field)"
              :can-clear="canEdit && setting.editable && setting.source === 'database'"
              @clear="clear(setting.field)"
            />
          </div>
        </div>
      </BaseCard>

      <BaseCard v-if="groups.length === 0">
        <p class="text-sm text-muted">{{ t('platformSettings.emptySection') }}</p>
      </BaseCard>
    </template>

    <!-- Sticky save bar: the change set is always visible while scrolling. -->
    <Transition name="fade">
      <div
        v-if="hasChanges && canEdit"
        class="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface/95 px-4 py-3 shadow-lg backdrop-blur"
      >
        <p class="flex items-center gap-2 text-sm text-muted">
          <AlertTriangle class="size-4 text-warning" aria-hidden="true" />
          {{ t('platformSettings.unsaved', { count: dirtyFields.length }) }}
        </p>
        <div class="flex items-center gap-2">
          <BaseButton variant="ghost" size="sm" :disabled="saving" @click="discard">
            <Undo class="size-4" aria-hidden="true" />
            {{ t('platformSettings.discard') }}
          </BaseButton>
          <BaseButton size="sm" :loading="saving" @click="save">
            <Save class="size-4" aria-hidden="true" />
            {{ t('action.saveChanges') }}
          </BaseButton>
        </div>
      </div>
    </Transition>
  </div>
</template>
