<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { FileText, Plus, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  activateAiPromptVersion,
  createAiPromptTemplate,
  createAiPromptVersion,
  fetchAiPromptTemplate,
  fetchAiPrompts,
  fetchAiTasks,
} from '@/services/aiAdminService'
import type { AiPromptTemplate, AiPromptVersion, AiTask } from '@/types/aiAdmin'
import { formatDateTime } from '@/utils/format'

/**
 * Platform AI prompt management.
 *
 * Prompt templates are grouped by task and key; their content lives in
 * append-only versions, and a template serves exactly one active version.
 * Editing means publishing a new version — never rewriting history — and the
 * version whitelist declares the placeholders a prompt may interpolate.
 */

const { t, locale } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_admin.manage'))

const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)

const templates = ref<AiPromptTemplate[]>([])
const tasks = ref<AiTask[]>([])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/** Rendered literally in the template — `{{` would be parsed as interpolation. */
function placeholder(variable: string): string {
  return `{{ ${variable} }}`
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [templatePage, taskPage] = await Promise.all([fetchAiPrompts(), fetchAiTasks()])
    templates.value = templatePage.data
    tasks.value = taskPage.data
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

/* ---------------------------------------------------------------- template */

const templateOpen = ref(false)
const detailLoading = ref(false)
const detail = ref<AiPromptTemplate | null>(null)
const selectedVersion = ref<AiPromptVersion | null>(null)
const activatingVersionId = ref<number | null>(null)

async function openTemplate(template: AiPromptTemplate): Promise<void> {
  detail.value = template
  selectedVersion.value = template.active_version ?? null
  templateOpen.value = true
  detailLoading.value = true

  try {
    const full = await fetchAiPromptTemplate(template.id)
    detail.value = full
    selectedVersion.value =
      full.versions?.find((version) => version.id === full.active_version_id) ?? null

    const index = templates.value.findIndex((candidate) => candidate.id === template.id)
    if (index !== -1) templates.value[index] = full
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    detailLoading.value = false
  }
}

async function activateVersion(version: AiPromptVersion): Promise<void> {
  if (!detail.value || activatingVersionId.value !== null) return

  activatingVersionId.value = version.id

  try {
    const active = await activateAiPromptVersion(detail.value.id, version.id)

    if (detail.value.versions) {
      for (const candidate of detail.value.versions) candidate.is_active = candidate.id === version.id
    }

    detail.value.active_version_id = version.id
    selectedVersion.value = active
    toast.success(t('aiAdmin.prompts.activated', { version: version.version }))
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    activatingVersionId.value = null
  }
}

/* ------------------------------------------------------- create a template */

const createOpen = ref(false)
const createError = ref<string | null>(null)
const createFields = ref<Record<string, string[]>>({})

const createForm = reactive({
  task_key: '',
  key: '',
  name: '',
  description: '',
})

const taskOptions = computed(() =>
  tasks.value.map((task) => ({ value: task.key, label: task.label })),
)

function openCreate(): void {
  createError.value = null
  createFields.value = {}
  createForm.task_key = tasks.value[0]?.key ?? ''
  createForm.key = ''
  createForm.name = ''
  createForm.description = ''
  createOpen.value = true
}

async function saveCreate(): Promise<void> {
  if (saving.value) return

  saving.value = true
  createError.value = null
  createFields.value = {}

  try {
    await createAiPromptTemplate({
      task_key: createForm.task_key,
      key: createForm.key.trim(),
      name: createForm.name.trim(),
      description: createForm.description.trim() || null,
    })

    createOpen.value = false
    toast.success(t('aiAdmin.prompts.templateCreated'))
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      createFields.value = caught.fields ?? {}
      createError.value = caught.message
    } else {
      createError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* --------------------------------------------------------- create a version */

const versionOpen = ref(false)
const versionError = ref<string | null>(null)
const versionFields = ref<Record<string, string[]>>({})

const versionForm = reactive({
  locale: locale.value,
  system_prompt: '',
  user_prompt: '',
  variables: '',
  change_note: '',
  activate: true,
})

const localeOptions = computed(() => [
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'العربية' },
])

function openVersion(): void {
  versionError.value = null
  versionFields.value = {}
  versionForm.locale = locale.value
  versionForm.system_prompt = selectedVersion.value?.system_prompt ?? ''
  versionForm.user_prompt = selectedVersion.value?.user_prompt ?? ''
  versionForm.variables = (selectedVersion.value?.variables ?? []).join(', ')
  versionForm.change_note = ''
  versionForm.activate = true
  versionOpen.value = true
}

async function saveVersion(): Promise<void> {
  if (!detail.value || saving.value) return

  if (versionForm.system_prompt.trim() === '') {
    versionFields.value = { system_prompt: [t('aiAdmin.prompts.systemPromptRequired')] }
    return
  }

  saving.value = true
  versionError.value = null
  versionFields.value = {}

  try {
    const version = await createAiPromptVersion(detail.value.id, {
      locale: versionForm.locale,
      system_prompt: versionForm.system_prompt,
      user_prompt: versionForm.user_prompt.trim() || null,
      variables: versionForm.variables
        .split(',')
        .map((variable) => variable.trim())
        .filter((variable) => variable !== ''),
      change_note: versionForm.change_note.trim() || null,
      activate: versionForm.activate,
    })

    versionOpen.value = false
    toast.success(versionForm.activate ? t('aiAdmin.prompts.versionCreatedActive') : t('aiAdmin.prompts.versionCreated'))
    await openTemplateRefresh(detail.value.id)
    selectedVersion.value = version
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      versionFields.value = caught.fields ?? {}
      versionError.value = caught.message
    } else {
      versionError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

async function openTemplateRefresh(templateId: number): Promise<void> {
  try {
    const full = await fetchAiPromptTemplate(templateId)
    detail.value = full
    selectedVersion.value =
      full.versions?.find((version) => version.id === full.active_version_id) ?? null

    const index = templates.value.findIndex((candidate) => candidate.id === templateId)
    if (index !== -1) templates.value[index] = full
  } catch (caught) {
    toast.error(errorMessage(caught))
  }
}

onMounted(load)
</script>

<template>
  <div>
    <PageHeader :title="t('aiAdmin.prompts.title')" :description="t('aiAdmin.prompts.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('shop.common.retry') }}
        </BaseButton>
        <BaseButton v-if="canManage && tasks.length > 0" :icon="Plus" @click="openCreate">
          {{ t('aiAdmin.prompts.createTemplate') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" class="mb-4">
      {{ t('aiAdmin.prompts.hint') }}
    </BaseAlert>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
    </div>

    <template v-else>
      <BaseEmptyState
        v-if="templates.length === 0"
        :icon="FileText"
        :title="t('aiAdmin.prompts.emptyTitle')"
        :description="t('aiAdmin.prompts.emptyBody')"
        class="surface"
      >
        <template v-if="canManage && tasks.length > 0" #action>
          <BaseButton :icon="Plus" @click="openCreate">{{ t('aiAdmin.prompts.createTemplate') }}</BaseButton>
        </template>
      </BaseEmptyState>

      <ul v-else class="divide-y divide-line rounded-lg border border-line">
        <li v-for="template in templates" :key="template.id" class="flex flex-wrap items-center gap-4 p-4">
          <div class="min-w-0 flex-1">
            <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
              {{ template.name }}
              <BaseBadge tone="brand">{{ template.task?.key ?? template.task_id }}</BaseBadge>
              <BaseBadge v-if="template.active_version" tone="success">
                {{ t('aiAdmin.prompts.activeVersion', { version: template.active_version.version }) }}
              </BaseBadge>
              <BaseBadge v-else tone="warning">{{ t('aiAdmin.prompts.noActiveVersion') }}</BaseBadge>
            </p>
            <p class="mt-0.5 text-caption text-muted">
              <span class="font-mono" dir="ltr">{{ template.key }}</span>
              · {{ t('aiAdmin.prompts.versionsCount', { count: template.versions_count ?? 0 }) }}
            </p>
            <p v-if="template.description" class="mt-1 max-w-2xl text-caption text-muted">{{ template.description }}</p>
          </div>

          <BaseButton variant="secondary" size="sm" :icon="FileText" @click="openTemplate(template)">
            {{ t('aiAdmin.prompts.open') }}
          </BaseButton>
        </li>
      </ul>
    </template>

    <!-- Template detail -->
    <BaseModal
      v-if="detail"
      :open="templateOpen"
      :title="detail.name"
      :description="t('aiAdmin.prompts.detailDescription', { task: detail.task?.label ?? '', key: detail.key })"
      size="xl"
      @close="templateOpen = false"
    >
      <div v-if="detailLoading" class="space-y-3">
        <BaseSkeleton block height="h-24" />
        <BaseSkeleton block height="h-24" />
      </div>

      <div v-else class="space-y-6">
        <div v-if="canManage" class="flex flex-wrap justify-end gap-2">
          <BaseButton size="sm" :icon="Plus" @click="openVersion">
            {{ t('aiAdmin.prompts.newVersion') }}
          </BaseButton>
        </div>

        <BaseEmptyState
          v-if="!detail.versions || detail.versions.length === 0"
          :icon="FileText"
          :title="t('aiAdmin.prompts.noVersionsTitle')"
          :description="t('aiAdmin.prompts.noVersionsBody')"
          compact
        />

        <ol v-else class="space-y-2">
          <li
            v-for="version in detail.versions"
            :key="version.id"
            class="rounded-lg border p-4"
            :class="version.id === selectedVersion?.id ? 'border-brand bg-brand-soft' : 'border-line bg-surface'"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                  {{ t('aiAdmin.prompts.versionLabel', { version: version.version }) }}
                  <BaseBadge tone="neutral">{{ version.locale }}</BaseBadge>
                  <BaseBadge v-if="version.is_active" tone="success">{{ t('aiAdmin.prompts.active') }}</BaseBadge>
                </p>
                <p class="mt-0.5 text-caption text-muted">
                  {{ formatDateTime(version.created_at) }}
                  <template v-if="version.created_by"> · {{ version.created_by.name }}</template>
                </p>
                <p v-if="version.change_note" class="mt-1 text-caption text-muted">{{ version.change_note }}</p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <BaseButton variant="ghost" size="sm" @click="selectedVersion = version">
                  {{ t('aiAdmin.prompts.view') }}
                </BaseButton>
                <BaseButton
                  v-if="canManage && !version.is_active"
                  variant="secondary"
                  size="sm"
                  :loading="activatingVersionId === version.id"
                  @click="activateVersion(version)"
                >
                  {{ t('aiAdmin.prompts.activate') }}
                </BaseButton>
              </div>
            </div>
          </li>
        </ol>

        <div v-if="selectedVersion" class="space-y-4 border-t border-line pt-4">
          <div>
            <p class="text-sm font-semibold text-ink">{{ t('aiAdmin.prompts.systemPromptLabel') }}</p>
            <pre class="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-2 p-3 text-caption text-ink" dir="auto">{{ selectedVersion.system_prompt }}</pre>
          </div>

          <div v-if="selectedVersion.user_prompt">
            <p class="text-sm font-semibold text-ink">{{ t('aiAdmin.prompts.userPromptLabel') }}</p>
            <pre class="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-2 p-3 text-caption text-ink" dir="auto">{{ selectedVersion.user_prompt }}</pre>
          </div>

          <div v-if="selectedVersion.variables.length > 0">
            <p class="text-sm font-semibold text-ink">{{ t('aiAdmin.prompts.variablesLabel') }}</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <span
                v-for="variable in selectedVersion.variables"
                :key="variable"
                class="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-caption text-muted"
                dir="ltr"
              >
                {{ placeholder(variable) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </BaseModal>

    <!-- Create template -->
    <BaseModal
      :open="createOpen"
      :title="t('aiAdmin.prompts.createTemplateTitle')"
      :description="t('aiAdmin.prompts.createTemplateDescription')"
      @close="createOpen = false"
    >
      <BaseAlert v-if="createError" tone="danger" class="mb-4">{{ createError }}</BaseAlert>

      <form class="space-y-4" @submit.prevent="saveCreate">
        <BaseSelect
          v-model="createForm.task_key"
          :options="taskOptions"
          :label="t('aiAdmin.prompts.taskLabel')"
          :error="createFields.task_key?.[0] ?? null"
        />
        <BaseInput
          v-model="createForm.key"
          :label="t('aiAdmin.prompts.keyLabel')"
          :hint="t('aiAdmin.prompts.keyHint')"
          :error="createFields.key?.[0] ?? null"
          required
        />
        <BaseInput
          v-model="createForm.name"
          :label="t('common.name')"
          :error="createFields.name?.[0] ?? null"
          required
        />
        <BaseTextarea
          v-model="createForm.description"
          :label="t('common.description')"
          :hint="t('common.optional')"
          :error="createFields.description?.[0] ?? null"
        />
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="createOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="saveCreate">{{ t('action.create') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- New version -->
    <BaseModal
      v-if="detail"
      :open="versionOpen"
      :title="t('aiAdmin.prompts.newVersionTitle', { name: detail.name })"
      :description="t('aiAdmin.prompts.newVersionDescription')"
      size="lg"
      @close="versionOpen = false"
    >
      <BaseAlert v-if="versionError" tone="danger" class="mb-4">{{ versionError }}</BaseAlert>

      <form class="space-y-4" @submit.prevent="saveVersion">
        <BaseSelect
          v-model="versionForm.locale"
          :options="localeOptions"
          :label="t('common.locale')"
          :error="versionFields.locale?.[0] ?? null"
        />
        <BaseTextarea
          v-model="versionForm.system_prompt"
          :label="t('aiAdmin.prompts.systemPromptLabel')"
          :hint="t('aiAdmin.prompts.systemPromptHint')"
          :error="versionFields.system_prompt?.[0] ?? null"
          :rows="8"
          required
        />
        <BaseTextarea
          v-model="versionForm.user_prompt"
          :label="t('aiAdmin.prompts.userPromptLabel')"
          :hint="t('aiAdmin.prompts.userPromptHint')"
          :error="versionFields.user_prompt?.[0] ?? null"
        />
        <BaseInput
          v-model="versionForm.variables"
          :label="t('aiAdmin.prompts.variablesLabel')"
          :hint="t('aiAdmin.prompts.variablesHint')"
          :error="versionFields.variables?.[0] ?? versionFields['variables.0']?.[0] ?? null"
        />
        <BaseInput
          v-model="versionForm.change_note"
          :label="t('aiAdmin.prompts.changeNoteLabel')"
          :hint="t('common.optional')"
          :error="versionFields.change_note?.[0] ?? null"
        />
        <BaseSwitch
          v-model="versionForm.activate"
          :label="t('aiAdmin.prompts.activateLabel')"
          :hint="t('aiAdmin.prompts.activateHint')"
        />
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="versionOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="saveVersion">{{ t('aiAdmin.prompts.publish') }}</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
