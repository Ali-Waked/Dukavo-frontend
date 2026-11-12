<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  Archive,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Undo,
  Upload,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  archivePlatformAutomationTemplate,
  createPlatformAutomationTemplate,
  deletePlatformAutomationTemplate,
  fetchPlatformAutomationMeta,
  fetchPlatformAutomationTemplates,
  fetchPlatformAutomationTemplateVersions,
  publishPlatformAutomationTemplate,
  restorePlatformAutomationTemplate,
  updatePlatformAutomationTemplate,
} from '@/services/automationService'
import type { Paginated } from '@/types/api'
import type {
  AutomationCondition,
  AutomationAction,
  AutomationConfigurationField,
  AutomationMeta,
  AutomationTemplate,
  AutomationTemplateStatus,
  AutomationTemplateVersion,
  AutomationTrigger,
} from '@/types/automation'
import { formatDateTime } from '@/utils/format'

/**
 * Platform template administration.
 *
 * A template is a global blueprint, never an executable rule. The author sets
 * the same closed vocabulary the execution engine understands, and publishing
 * a version never rewrites a merchant's installed copy: the merchant receives
 * an offered update instead.
 */

interface PlatformMeta extends AutomationMeta {
  categories: string[]
}

const PER_PAGE = 15

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.isPlatformUser && auth.can('automation.manage'))

const rows = ref<AutomationTemplate[]>([])
const meta = ref<Paginated<AutomationTemplate>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)
const search = ref('')
const debouncedSearch = useDebounce(search, 300)
const activeTab = ref<AutomationTemplateStatus | 'all'>('active')
const statusFilter = computed(() => (activeTab.value === 'all' ? '' : activeTab.value))
const triggerFilter = ref('')

const definitions = ref<PlatformMeta | null>(null)
const definitionsLoading = ref(false)

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('automation.name') },
  { key: 'category', label: t('automation.categoryLabel') },
  { key: 'trigger', label: t('automation.trigger') },
  { key: 'version', label: t('automation.version') },
  { key: 'status', label: t('common.status') },
  { key: 'installations', label: t('automation.platform.installations') },
  { key: 'updated', label: t('common.updatedAt') },
  { key: 'actions', label: '', align: 'end', width: '250px' },
])

const statusTabs = computed<TabItem[]>(() => [
  { key: 'active', label: t('automation.platform.tabActive') },
  { key: 'archived', label: t('automation.platform.tabArchived') },
  { key: 'draft', label: t('automation.platform.tabDrafts') },
  { key: 'all', label: t('automation.platform.tabAll') },
])

const emptyTitle = computed(() =>
  activeTab.value === 'archived'
    ? t('automation.platform.emptyArchivedTitle')
    : t('automation.platform.emptyTitle'),
)

const emptyBody = computed(() =>
  activeTab.value === 'archived'
    ? t('automation.platform.emptyArchivedBody')
    : t('automation.platform.emptyBody'),
)

const triggerOptions = computed(() => [
  { value: '', label: t('automation.allTriggers') },
  ...(definitions.value?.triggers ?? []).map((trigger) => ({
    value: trigger.key,
    label: trigger.label,
  })),
])

const formTriggerOptions = computed(() =>
  (definitions.value?.triggers ?? []).map((trigger) => ({
    value: trigger.key,
    label: trigger.label,
  })),
)

const categoryOptions = computed(() =>
  (definitions.value?.categories ?? [
    'orders',
    'inventory',
    'conversations',
    'recovery',
    'customers',
    'scheduled',
    'general',
  ]).map((category) => ({ value: category, label: categoryLabel(category) })),
)

function categoryLabel(category: string): string {
  return tDynamic('automation.category', category)
}

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof ApiError && caught.message ? caught.message : fallback
}

async function loadDefinitions(): Promise<void> {
  definitionsLoading.value = true

  try {
    definitions.value = (await fetchPlatformAutomationMeta()) as PlatformMeta
  } catch {
    // The form shows an explanatory error rather than inventing a vocabulary.
  } finally {
    definitionsLoading.value = false
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const result = await fetchPlatformAutomationTemplates({
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedSearch.value || undefined,
      status: statusFilter.value ? (statusFilter.value as AutomationTemplateStatus) : undefined,
      trigger: triggerFilter.value ? (triggerFilter.value as AutomationTrigger) : undefined,
    })
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : errorMessage(caught, t('error.title'))
  } finally {
    loading.value = false
  }
}

function resetFilters(): void {
  search.value = ''
  activeTab.value = 'active'
  triggerFilter.value = ''
  page.value = 1
}

function selectStatusTab(key: string): void {
  activeTab.value = key as AutomationTemplateStatus | 'all'
}

watch(debouncedSearch, () => {
  page.value = 1
  void load()
})

watch([activeTab, triggerFilter], () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

/* -------------------------------------------------------------------- form */

interface TemplateForm {
  key: string
  name: string
  description: string
  category: string
  trigger: string
  icon: string
  sortOrder: string
  version: string
  changelog: string
  conditions: string
  actions: string
  schema: string
}

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string>>({})

const blankForm = (): TemplateForm => ({
  key: '',
  name: '',
  description: '',
  category: 'orders',
  trigger: definitions.value?.triggers[0]?.key ?? 'order.created',
  icon: '',
  sortOrder: '0',
  version: '',
  changelog: '',
  conditions: '[]',
  actions: '[\n  {\n    "type": "create_task",\n    "config": { "title": "Review {{ order_number }}" }\n  }\n]',
  schema: '[]',
})

const form = reactive<TemplateForm>(blankForm())

function openCreate(): void {
  editingId.value = null
  Object.assign(form, blankForm())
  fieldErrors.value = {}
  formError.value = null
  formOpen.value = true
}

function openEdit(template: AutomationTemplate): void {
  editingId.value = template.id
  fieldErrors.value = {}
  formError.value = null

  Object.assign(form, {
    key: template.key,
    name: template.name,
    description: template.description ?? '',
    category: template.category,
    trigger: template.trigger,
    icon: template.icon ?? '',
    sortOrder: String(template.sort_order),
    version: '',
    changelog: '',
    conditions: JSON.stringify(template.conditions ?? [], null, 2),
    actions: JSON.stringify(template.actions ?? [], null, 2),
    schema: JSON.stringify(template.configuration_schema ?? [], null, 2),
  })

  formOpen.value = true
}

function parseJsonArray(value: string, label: string): unknown[] | null {
  try {
    const parsed = JSON.parse(value)
    if (!Array.isArray(parsed)) {
      formError.value = t('automation.platform.invalidJson')
      fieldErrors.value[label] = t('automation.platform.invalidJson')
      return null
    }
    return parsed
  } catch {
    formError.value = t('automation.platform.invalidJson')
    fieldErrors.value[label] = t('automation.platform.invalidJson')
    return null
  }
}

async function save(): Promise<void> {
  fieldErrors.value = {}
  formError.value = null

  if (form.name.trim() === '') {
    fieldErrors.value.name = t('validation.required')
    formError.value = t('validation.fixFields')
    return
  }

  if (form.description.trim() === '') {
    fieldErrors.value.description = t('validation.required')
    formError.value = t('validation.fixFields')
    return
  }

  const conditions = parseJsonArray(form.conditions, 'conditions')
  if (conditions === null) return
  const actions = parseJsonArray(form.actions, 'actions')
  if (actions === null) return
  const schema = parseJsonArray(form.schema, 'configuration_schema')
  if (schema === null) return

  saving.value = true

  const payload = {
    ...(editingId.value === null ? { key: form.key.trim() || undefined } : {}),
    name: form.name.trim(),
    description: form.description.trim(),
    category: form.category,
    trigger: form.trigger as AutomationTrigger,
    conditions: conditions as AutomationCondition[],
    actions: actions as AutomationAction[],
    configuration_schema: schema as AutomationConfigurationField[],
    icon: form.icon.trim() || null,
    sort_order: Math.max(0, Number.parseInt(form.sortOrder, 10) || 0),
    ...(form.version.trim() ? { version: form.version.trim() } : {}),
    ...(form.changelog.trim() ? { changelog: form.changelog.trim() } : {}),
  }

  try {
    if (editingId.value === null) {
      await createPlatformAutomationTemplate(payload)
      toast.success(t('automation.platform.created'))
    } else {
      await updatePlatformAutomationTemplate(editingId.value, payload)
      toast.success(t('automation.platform.updated'))
    }

    formOpen.value = false
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.isValidation && caught.fields) {
      const flat: Record<string, string> = {}
      for (const [key, messages] of Object.entries(caught.fields)) {
        if (messages[0]) flat[key] = messages[0]
      }
      fieldErrors.value = flat
      formError.value = t('validation.fixFields')
    } else {
      formError.value = errorMessage(caught, t('error.title'))
    }
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------ publish / lifecycle */

const busyId = ref<number | null>(null)

async function publish(template: AutomationTemplate): Promise<void> {
  busyId.value = template.id

  try {
    await publishPlatformAutomationTemplate(template.id)
    toast.success(t('automation.platform.published'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    busyId.value = null
  }
}

type TemplateTransition = 'archive' | 'restore'

const pendingTransition = ref<{ template: AutomationTemplate; action: TemplateTransition } | null>(null)
const transitioning = ref(false)

function askArchive(template: AutomationTemplate): void {
  pendingTransition.value = { template, action: 'archive' }
}

function askRestore(template: AutomationTemplate): void {
  pendingTransition.value = { template, action: 'restore' }
}

const transitionTitle = computed(() =>
  pendingTransition.value?.action === 'restore'
    ? t('automation.platform.restoreTitle')
    : t('automation.platform.archiveTitle'),
)

const transitionBody = computed(() => {
  const name = pendingTransition.value?.template.name ?? ''

  return pendingTransition.value?.action === 'restore'
    ? t('automation.platform.restoreBody', { name })
    : t('automation.platform.archiveBody', { name })
})

const transitionConfirmLabel = computed(() =>
  pendingTransition.value?.action === 'restore'
    ? t('automation.platform.restore')
    : t('automation.platform.archive'),
)

/**
 * Reflect a lifecycle change in the current page without a full reload.
 *
 * When the new status no longer belongs to the selected tab the row is removed;
 * otherwise it is replaced with the server's representation. Removing the last
 * row of a later page steps back one page so the operator never sees a false
 * empty state.
 */
function applyTemplateTransition(updated: AutomationTemplate): void {
  const index = rows.value.findIndex((row) => row.id === updated.id)
  if (index === -1) return

  const staysVisible = activeTab.value === 'all' || activeTab.value === updated.status

  if (staysVisible) {
    rows.value[index] = { ...rows.value[index], ...updated }
    return
  }

  rows.value.splice(index, 1)

  if (meta.value) {
    meta.value.total = Math.max(0, meta.value.total - 1)
    meta.value.to = rows.value.length > 0 ? (meta.value.from ?? 1) + rows.value.length - 1 : null
  }

  if (rows.value.length === 0 && page.value > 1) {
    page.value -= 1
  }
}

async function confirmTransition(): Promise<void> {
  const pending = pendingTransition.value
  if (!pending) return

  transitioning.value = true
  busyId.value = pending.template.id

  try {
    const updated =
      pending.action === 'archive'
        ? await archivePlatformAutomationTemplate(pending.template.id)
        : await restorePlatformAutomationTemplate(pending.template.id)

    applyTemplateTransition(updated)

    if (pending.action === 'archive') {
      toast.success(t('automation.platform.archivedToast'))
    } else {
      toast.success(t('automation.platform.restoredToast'))
    }

    pendingTransition.value = null
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    transitioning.value = false
    busyId.value = null
  }
}

/* ----------------------------------------------------------------- delete */

const pendingDelete = ref<AutomationTemplate | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const template = pendingDelete.value
  if (!template) return

  deleting.value = true

  try {
    await deletePlatformAutomationTemplate(template.id)
    toast.success(t('automation.platform.deleted'))
    pendingDelete.value = null
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    deleting.value = false
  }
}

/* --------------------------------------------------------------- versions */

const versionsOpen = ref(false)
const versionsTemplate = ref<AutomationTemplate | null>(null)
const versions = ref<AutomationTemplateVersion[]>([])
const versionsLoading = ref(false)
const versionsError = ref<string | null>(null)

async function openVersions(template: AutomationTemplate): Promise<void> {
  versionsTemplate.value = template
  versions.value = []
  versionsError.value = null
  versionsOpen.value = true
  versionsLoading.value = true

  try {
    const result = await fetchPlatformAutomationTemplateVersions(template.id)
    versions.value = result.data
  } catch (caught) {
    versionsError.value = errorMessage(caught, t('error.title'))
  } finally {
    versionsLoading.value = false
  }
}

/* ----------------------------------------------------------------- labels */

function statusTone(status: AutomationTemplateStatus): BadgeTone {
  switch (status) {
    case 'active':
      return 'success'
    case 'draft':
      return 'warning'
    default:
      return 'neutral'
  }
}

onMounted(() => {
  void loadDefinitions()
  void load()
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="t('automation.platform.title')"
      :description="t('automation.platform.subtitle')"
    >
      <template v-if="canManage" #actions>
        <BaseButton :icon="Plus" :disabled="definitionsLoading" @click="openCreate">
          {{ t('automation.platform.newTemplate') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert tone="info">{{ t('automation.platform.globalHint') }}</BaseAlert>

    <BaseTabs
      :tabs="statusTabs"
      :model-value="activeTab"
      @update:model-value="selectStatusTab"
    />

    <div class="flex flex-wrap items-end gap-3">
      <BaseInput
        v-model="search"
        type="search"
        class="w-full sm:w-72"
        :label="t('action.search')"
        :placeholder="t('automation.platform.search')"
      />

      <BaseSelect
        v-model="triggerFilter"
        class="w-56"
        :label="t('automation.trigger')"
        :options="triggerOptions"
      />

      <BaseButton
        v-if="search || activeTab !== 'active' || triggerFilter"
        variant="ghost"
        @click="resetFilters"
      >
        {{ t('action.clearAll') }}
      </BaseButton>

      <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
        {{ t('action.refresh') }}
      </BaseButton>
    </div>

    <BaseAlert v-if="error" tone="danger">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" @click="load">{{ t('action.retry') }}</BaseButton>
      </div>
    </BaseAlert>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="template in rows" :key="template.id">
          <td class="px-4 py-3">
            <p class="font-medium text-ink">{{ template.name }}</p>
            <p class="mt-0.5 font-mono text-caption text-subtle">{{ template.key }}</p>
          </td>

          <td class="px-4 py-3 text-muted">{{ categoryLabel(template.category) }}</td>
          <td class="px-4 py-3 text-muted">{{ template.trigger_label }}</td>
          <td class="px-4 py-3 font-mono text-caption text-ink">{{ template.current_version }}</td>

          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(template.status)" dot>{{ template.status_label }}</BaseBadge>
          </td>

          <td class="px-4 py-3 text-muted">{{ template.installations_count ?? 0 }}</td>
          <td class="px-4 py-3 text-muted">{{ formatDateTime(template.updated_at) }}</td>

          <td class="px-4 py-3">
            <div class="flex flex-wrap justify-end gap-1">
              <BaseButton
                v-if="canManage"
                size="sm"
                variant="ghost"
                :icon="Pencil"
                :aria-label="t('action.edit')"
                @click="openEdit(template)"
              />

              <BaseButton
                v-if="canManage && template.status === 'draft'"
                size="sm"
                variant="secondary"
                :icon="Upload"
                :loading="busyId === template.id"
                @click="publish(template)"
              >
                {{ t('automation.platform.publish') }}
              </BaseButton>

              <BaseButton
                v-if="canManage && template.status === 'active'"
                size="sm"
                variant="ghost"
                :icon="Archive"
                :loading="busyId === template.id"
                @click="askArchive(template)"
              >
                {{ t('automation.platform.archive') }}
              </BaseButton>

              <BaseButton
                v-if="canManage && template.status === 'archived'"
                size="sm"
                variant="secondary"
                :icon="Undo"
                :loading="busyId === template.id"
                @click="askRestore(template)"
              >
                {{ t('automation.platform.restore') }}
              </BaseButton>

              <BaseButton
                size="sm"
                variant="ghost"
                :icon="Clock"
                :aria-label="t('automation.platform.versions')"
                @click="openVersions(template)"
              />

              <BaseButton
                v-if="canManage"
                size="sm"
                variant="ghost"
                :icon="Trash2"
                :aria-label="t('action.delete')"
                @click="pendingDelete = template"
              />
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            :icon="CheckCircle2"
            :title="emptyTitle"
            :description="emptyBody"
          />
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>

    <!-- ---------------------------------------------------------------- form -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('automation.platform.newTemplate') : t('automation.platform.editTemplate')"
      size="xl"
      @close="formOpen = false"
    >
      <form class="space-y-5" @submit.prevent="save">
        <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="form.name"
            :label="t('automation.name')"
            required
            :error="fieldErrors.name"
          />

          <BaseInput
            v-model="form.key"
            :label="t('automation.platform.key')"
            :hint="t('automation.platform.keyHint')"
            :disabled="editingId !== null"
            :error="fieldErrors.key"
          />

          <BaseSelect
            v-model="form.category"
            :label="t('automation.categoryLabel')"
            :options="categoryOptions"
            :error="fieldErrors.category"
          />

          <BaseSelect
            v-model="form.trigger"
            :label="t('automation.trigger')"
            :options="formTriggerOptions"
            :error="fieldErrors.trigger"
          />

          <BaseInput v-model="form.icon" :label="t('automation.platform.icon')" />

          <BaseInput
            v-model="form.sortOrder"
            type="number"
            min="0"
            :label="t('automation.platform.sortOrder')"
          />
        </div>

        <BaseTextarea
          v-model="form.description"
          :label="t('automation.description')"
          :rows="3"
          required
          :error="fieldErrors.description"
        />

        <BaseTextarea
          v-model="form.conditions"
          :label="t('automation.platform.conditions')"
          :hint="t('automation.platform.conditionsHint')"
          :rows="6"
          dir="ltr"
          class="font-mono"
          :error="fieldErrors.conditions"
        />

        <BaseTextarea
          v-model="form.actions"
          :label="t('automation.platform.actions')"
          :hint="t('automation.platform.actionsHint')"
          :rows="10"
          dir="ltr"
          class="font-mono"
          :error="fieldErrors.actions"
        />

        <BaseTextarea
          v-model="form.schema"
          :label="t('automation.platform.schema')"
          :hint="t('automation.platform.schemaHint')"
          :rows="8"
          dir="ltr"
          class="font-mono"
          :error="fieldErrors.configuration_schema"
        />

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="form.version"
            :label="t('automation.platform.version')"
            :hint="t('automation.platform.versionHint')"
            placeholder="1.1.0"
            :error="fieldErrors.version"
          />

          <BaseInput
            v-model="form.changelog"
            :label="t('automation.platform.changelog')"
            :error="fieldErrors.changelog"
          />
        </div>

        <div class="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <BaseButton variant="secondary" @click="formOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton type="submit" :loading="saving">{{ t('action.save') }}</BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- ------------------------------------------------------------ versions -->
    <BaseModal
      :open="versionsOpen"
      :title="t('automation.platform.versionHistory')"
      size="lg"
      @close="versionsOpen = false"
    >
      <div class="space-y-3">
        <p class="text-small text-muted">{{ versionsTemplate?.name }}</p>

        <p v-if="versionsLoading" class="py-6 text-center text-small text-muted">
          {{ t('action.loading') }}
        </p>
        <BaseAlert v-else-if="versionsError" tone="danger">{{ versionsError }}</BaseAlert>
        <p v-else-if="versions.length === 0" class="py-6 text-center text-small text-muted">
          {{ t('automation.platform.noVersions') }}
        </p>

        <div v-else class="space-y-2">
          <div
            v-for="version in versions"
            :key="version.id"
            class="rounded-lg border border-line p-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <BaseBadge tone="neutral">{{ version.version }}</BaseBadge>
              <span class="text-caption text-subtle">{{ formatDateTime(version.created_at) }}</span>
            </div>
            <p class="mt-2 text-sm font-medium text-ink">{{ version.name }}</p>
            <p v-if="version.changelog" class="mt-1 text-small text-muted">{{ version.changelog }}</p>
          </div>
        </div>
      </div>
    </BaseModal>

    <!-- ---------------------------------------------------------- lifecycle -->
    <BaseModal
      :open="pendingTransition !== null"
      :title="transitionTitle"
      size="sm"
      @close="pendingTransition = null"
    >
      <p class="text-body text-muted">{{ transitionBody }}</p>

      <div class="mt-6 flex justify-end gap-2">
        <BaseButton variant="secondary" :disabled="transitioning" @click="pendingTransition = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton
          :variant="pendingTransition?.action === 'restore' ? 'primary' : 'danger'"
          :loading="transitioning"
          @click="confirmTransition"
        >
          {{ transitionConfirmLabel }}
        </BaseButton>
      </div>
    </BaseModal>

    <!-- -------------------------------------------------------------- delete -->
    <BaseModal
      :open="pendingDelete !== null"
      :title="t('automation.platform.deleteTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-body text-muted">
        {{ t('automation.platform.deleteBody', { name: pendingDelete?.name ?? '' }) }}
      </p>

      <div class="mt-6 flex justify-end gap-2">
        <BaseButton variant="secondary" @click="pendingDelete = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="confirmDelete">
          {{ t('action.delete') }}
        </BaseButton>
      </div>
    </BaseModal>
  </div>
</template>
