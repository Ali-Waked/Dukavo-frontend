<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Pencil, Plus, RefreshCw, Sparkles, Trash2, Workflow } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchAiProviders,
  fetchAiTasks,
  seedAiTasks,
  syncAiTaskRoutes,
  updateAiTask,
} from '@/services/aiAdminService'
import type { AiProvider, AiTask } from '@/types/aiAdmin'

/**
 * Platform AI routing.
 *
 * Every AI task names the provider chain that serves it: the first hop is the
 * primary, the rest are fallbacks in listed order. Editing a chain replaces
 * the whole chain, so a task is never observed mid-edit, and quotas are
 * policy, not provider courtesy — retries and failovers all count.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_admin.manage'))

const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)
const seeding = ref(false)

const tasks = ref<AiTask[]>([])
const providers = ref<AiProvider[]>([])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [taskPage, providerPage] = await Promise.all([fetchAiTasks(), fetchAiProviders()])
    tasks.value = taskPage.data
    providers.value = providerPage.data
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function seed(): Promise<void> {
  if (seeding.value) return

  seeding.value = true

  try {
    const result = await seedAiTasks()
    toast.success(t('aiAdmin.routing.seeded', { count: result.created }))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    seeding.value = false
  }
}

function chainLabel(task: AiTask): string {
  if (!task.routes || task.routes.length === 0) return t('aiAdmin.routing.unrouted')

  return task.routes
    .map((route) => {
      const providerName = route.provider?.name ?? `#${route.provider_id}`
      return route.model ? `${providerName} (${route.model})` : providerName
    })
    .join(' → ')
}

function limitSummary(task: AiTask): string {
  const parts: string[] = []

  if (task.daily_per_user > 0) parts.push(t('aiAdmin.routing.perUser', { count: task.daily_per_user }))
  if (task.daily_per_tenant > 0) parts.push(t('aiAdmin.routing.perTenant', { count: task.daily_per_tenant }))
  if (task.monthly_per_tenant > 0) parts.push(t('aiAdmin.routing.perTenantMonthly', { count: task.monthly_per_tenant }))
  if (task.monthly_platform_requests > 0) {
    parts.push(t('aiAdmin.routing.platformMonthly', { count: task.monthly_platform_requests }))
  }

  return parts.length > 0 ? parts.join(' · ') : t('aiAdmin.routing.noLimits')
}

/* ------------------------------------------------------------- task policy */

const policyOpen = ref(false)
const policyTask = ref<AiTask | null>(null)
const policyError = ref<string | null>(null)
const policyFields = ref<Record<string, string[]>>({})

const policyForm = reactive({
  label: '',
  enabled: false,
  daily_per_user: '0',
  daily_per_tenant: '0',
  monthly_per_tenant: '0',
  monthly_platform_requests: '0',
  max_output_tokens: '',
  temperature: '',
  timeout_seconds: '',
  max_retries: '',
})

function openPolicy(task: AiTask): void {
  policyTask.value = task
  policyError.value = null
  policyFields.value = {}
  policyForm.label = task.label
  policyForm.enabled = task.enabled
  policyForm.daily_per_user = String(task.daily_per_user)
  policyForm.daily_per_tenant = String(task.daily_per_tenant)
  policyForm.monthly_per_tenant = String(task.monthly_per_tenant)
  policyForm.monthly_platform_requests = String(task.monthly_platform_requests)
  policyForm.max_output_tokens = task.max_output_tokens !== null ? String(task.max_output_tokens) : ''
  policyForm.temperature = task.temperature !== null ? String(task.temperature) : ''
  policyForm.timeout_seconds = task.timeout_seconds !== null ? String(task.timeout_seconds) : ''
  policyForm.max_retries = task.max_retries !== null ? String(task.max_retries) : ''
  policyOpen.value = true
}

async function savePolicy(): Promise<void> {
  if (!policyTask.value || saving.value) return

  saving.value = true
  policyError.value = null
  policyFields.value = {}

  try {
    const updated = await updateAiTask(policyTask.value.id, {
      label: policyForm.label.trim(),
      enabled: policyForm.enabled,
      daily_per_user: Number(policyForm.daily_per_user) || 0,
      daily_per_tenant: Number(policyForm.daily_per_tenant) || 0,
      monthly_per_tenant: Number(policyForm.monthly_per_tenant) || 0,
      monthly_platform_requests: Number(policyForm.monthly_platform_requests) || 0,
      max_output_tokens: policyForm.max_output_tokens.trim() === '' ? null : Number(policyForm.max_output_tokens),
      temperature: policyForm.temperature.trim() === '' ? null : Number(policyForm.temperature),
      timeout_seconds: policyForm.timeout_seconds.trim() === '' ? null : Number(policyForm.timeout_seconds),
      max_retries: policyForm.max_retries.trim() === '' ? null : Number(policyForm.max_retries),
    })

    Object.assign(policyTask.value, updated)
    policyOpen.value = false
    toast.success(t('aiAdmin.routing.policySaved'))
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      policyFields.value = caught.fields ?? {}
      policyError.value = caught.message
    } else {
      policyError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------------ chain editor */

const chainOpen = ref(false)
const chainTask = ref<AiTask | null>(null)
const chainError = ref<string | null>(null)
const chainFields = ref<Record<string, string[]>>({})

interface HopForm {
  provider_id: string
  model: string
  max_output_tokens: string
  temperature: string
  timeout_seconds: string
  max_retries: string
}

const hops = ref<HopForm[]>([])

const providerOptions = computed(() =>
  providers.value.map((provider) => ({
    value: String(provider.id),
    label: provider.enabled ? provider.name : `${provider.name} (${t('aiAdmin.provider.disabled')})`,
  })),
)

function emptyHop(): HopForm {
  return {
    provider_id: providers.value[0] !== undefined ? String(providers.value[0].id) : '',
    model: '',
    max_output_tokens: '',
    temperature: '',
    timeout_seconds: '',
    max_retries: '',
  }
}

function openChain(task: AiTask): void {
  chainTask.value = task
  chainError.value = null
  chainFields.value = {}
  hops.value = (task.routes ?? []).map((route) => ({
    provider_id: String(route.provider_id),
    model: route.model ?? '',
    max_output_tokens: route.max_output_tokens !== null ? String(route.max_output_tokens) : '',
    temperature: route.temperature !== null ? String(route.temperature) : '',
    timeout_seconds: String(route.timeout_seconds),
    max_retries: String(route.max_retries),
  }))

  if (hops.value.length === 0) hops.value = [emptyHop()]

  chainOpen.value = true
}

function addHop(): void {
  hops.value.push(emptyHop())
}

function removeHop(index: number): void {
  hops.value.splice(index, 1)
}

async function saveChain(): Promise<void> {
  if (!chainTask.value || saving.value) return

  if (hops.value.length === 0 || providers.value.length === 0) {
    chainError.value = t('aiAdmin.routing.chainNeedsHop')
    return
  }

  saving.value = true
  chainError.value = null
  chainFields.value = {}

  try {
    const result = await syncAiTaskRoutes(
      chainTask.value.id,
      hops.value.map((hop, index) => ({
        provider_id: Number(hop.provider_id),
        model: hop.model.trim() || null,
        is_fallback: index > 0,
        max_output_tokens: hop.max_output_tokens.trim() === '' ? null : Number(hop.max_output_tokens),
        temperature: hop.temperature.trim() === '' ? null : Number(hop.temperature),
        timeout_seconds: Number(hop.timeout_seconds) || 0,
        max_retries: Number(hop.max_retries) || 0,
      })),
    )

    chainTask.value.routes = result.routes
    chainTask.value.enabled = result.task.enabled
    chainOpen.value = false
    toast.success(t('aiAdmin.routing.chainSaved'))
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      chainFields.value = caught.fields ?? {}
      chainError.value = caught.message
    } else {
      chainError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <PageHeader :title="t('aiAdmin.routing.title')" :description="t('aiAdmin.routing.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" class="mb-4">
      {{ t('aiAdmin.routing.hint') }}
    </BaseAlert>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
    </div>

    <template v-else>
      <BaseEmptyState
        v-if="tasks.length === 0"
        :icon="Workflow"
        :title="t('aiAdmin.routing.emptyTitle')"
        :description="t('aiAdmin.routing.emptyBody')"
        class="surface"
      >
        <template v-if="canManage" #action>
          <BaseButton :icon="Sparkles" :loading="seeding" @click="seed">
            {{ t('aiAdmin.routing.seed') }}
          </BaseButton>
        </template>
      </BaseEmptyState>

      <ul v-else class="divide-y divide-line rounded-lg border border-line">
        <li v-for="task in tasks" :key="task.id" class="flex flex-wrap items-start gap-4 p-4">
          <div class="min-w-0 flex-1">
            <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
              {{ task.label }}
              <BaseBadge :tone="task.enabled ? 'success' : 'neutral'" dot>
                {{ task.enabled ? t('aiAdmin.routing.enabled') : t('aiAdmin.routing.disabled') }}
              </BaseBadge>
              <BaseBadge v-if="!task.routes || task.routes.length === 0" tone="warning">
                {{ t('aiAdmin.routing.unrouted') }}
              </BaseBadge>
            </p>
            <p class="mt-0.5 text-caption text-muted">
              <span class="font-mono" dir="ltr">{{ task.key }}</span>
              · {{ limitSummary(task) }}
            </p>
            <p class="mt-1 text-caption text-muted">
              {{ t('aiAdmin.routing.chainLabel') }}: {{ chainLabel(task) }}
            </p>
            <p class="mt-0.5 text-caption text-muted">
              {{ t('aiAdmin.routing.promptTemplates', { count: task.prompt_templates_count ?? 0 }) }}
            </p>
          </div>

          <div v-if="canManage" class="flex flex-wrap items-center gap-2">
            <BaseButton variant="secondary" size="sm" :icon="Workflow" @click="openChain(task)">
              {{ t('aiAdmin.routing.editChain') }}
            </BaseButton>
            <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="openPolicy(task)">
              {{ t('aiAdmin.routing.editPolicy') }}
            </BaseButton>
          </div>
        </li>
      </ul>
    </template>

    <!-- Task policy -->
    <BaseModal
      v-if="policyTask"
      :open="policyOpen"
      :title="t('aiAdmin.routing.policyTitle', { task: policyTask.label })"
      :description="t('aiAdmin.routing.policyDescription')"
      size="lg"
      @close="policyOpen = false"
    >
      <BaseAlert v-if="policyError" tone="danger" class="mb-4">{{ policyError }}</BaseAlert>

      <form class="space-y-4" @submit.prevent="savePolicy">
        <BaseInput v-model="policyForm.label" :label="t('aiAdmin.routing.labelLabel')" :error="policyFields.label?.[0] ?? null" required />
        <BaseSwitch v-model="policyForm.enabled" :label="t('aiAdmin.routing.enabledLabel')" :hint="t('aiAdmin.routing.enabledHint')" />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="policyForm.daily_per_user"
            type="number"
            min="0"
            :label="t('aiAdmin.routing.perUserLabel')"
            :hint="t('aiAdmin.routing.zeroMeansNone')"
            :error="policyFields.daily_per_user?.[0] ?? null"
          />
          <BaseInput
            v-model="policyForm.daily_per_tenant"
            type="number"
            min="0"
            :label="t('aiAdmin.routing.perTenantLabel')"
            :hint="t('aiAdmin.routing.zeroMeansNone')"
            :error="policyFields.daily_per_tenant?.[0] ?? null"
          />
          <BaseInput
            v-model="policyForm.monthly_per_tenant"
            type="number"
            min="0"
            :label="t('aiAdmin.routing.perTenantMonthlyLabel')"
            :hint="t('aiAdmin.routing.zeroMeansNone')"
            :error="policyFields.monthly_per_tenant?.[0] ?? null"
          />
          <BaseInput
            v-model="policyForm.monthly_platform_requests"
            type="number"
            min="0"
            :label="t('aiAdmin.routing.platformMonthlyLabel')"
            :hint="t('aiAdmin.routing.zeroMeansNone')"
            :error="policyFields.monthly_platform_requests?.[0] ?? null"
          />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="policyForm.max_output_tokens"
            type="number"
            min="1"
            :label="t('aiAdmin.routing.maxOutputTokensLabel')"
            :hint="t('common.optional')"
            :error="policyFields.max_output_tokens?.[0] ?? null"
          />
          <BaseInput
            v-model="policyForm.temperature"
            type="number"
            min="0"
            max="2"
            step="0.1"
            :label="t('aiAdmin.routing.temperatureLabel')"
            :hint="t('common.optional')"
            :error="policyFields.temperature?.[0] ?? null"
          />
          <BaseInput
            v-model="policyForm.timeout_seconds"
            type="number"
            min="0"
            max="600"
            :label="t('aiAdmin.routing.timeoutLabel')"
            :hint="t('common.optional')"
            :error="policyFields.timeout_seconds?.[0] ?? null"
          />
          <BaseInput
            v-model="policyForm.max_retries"
            type="number"
            min="0"
            max="10"
            :label="t('aiAdmin.routing.maxRetriesLabel')"
            :hint="t('common.optional')"
            :error="policyFields.max_retries?.[0] ?? null"
          />
        </div>
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="policyOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="savePolicy">{{ t('action.saveChanges') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Chain editor -->
    <BaseModal
      v-if="chainTask"
      :open="chainOpen"
      :title="t('aiAdmin.routing.chainTitle', { task: chainTask.label })"
      :description="t('aiAdmin.routing.chainDescription')"
      size="xl"
      @close="chainOpen = false"
    >
      <BaseAlert v-if="chainError" tone="danger" class="mb-4">{{ chainError }}</BaseAlert>

      <BaseAlert v-if="providers.length === 0" tone="warning" class="mb-4">
        {{ t('aiAdmin.routing.noProviders') }}
      </BaseAlert>

      <ol class="space-y-4">
        <li
          v-for="(hop, index) in hops"
          :key="index"
          class="rounded-lg border border-line bg-surface-2 p-4"
        >
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p class="text-sm font-semibold text-ink">
              {{ index === 0 ? t('aiAdmin.routing.primaryHop') : t('aiAdmin.routing.fallbackHop', { position: index + 1 }) }}
            </p>
            <div v-if="canManage && hops.length > 1" class="flex items-center gap-2">
              <BaseButton
                variant="ghost"
                size="sm"
                :icon="Trash2"
                :aria-label="t('aiAdmin.routing.removeHop')"
                @click="removeHop(index)"
              />
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseSelect
              v-model="hop.provider_id"
              :options="providerOptions"
              :label="t('aiAdmin.routing.providerLabel')"
              :error="chainFields[`routes.${index}.provider_id`]?.[0] ?? null"
            />
            <BaseInput
              v-model="hop.model"
              :label="t('aiAdmin.routing.modelLabel')"
              :hint="t('aiAdmin.routing.modelHint')"
              :error="chainFields[`routes.${index}.model`]?.[0] ?? null"
            />
            <BaseInput
              v-model="hop.max_output_tokens"
              type="number"
              min="1"
              :label="t('aiAdmin.routing.maxOutputTokensLabel')"
              :hint="t('common.optional')"
              :error="chainFields[`routes.${index}.max_output_tokens`]?.[0] ?? null"
            />
            <BaseInput
              v-model="hop.temperature"
              type="number"
              min="0"
              max="2"
              step="0.1"
              :label="t('aiAdmin.routing.temperatureLabel')"
              :hint="t('common.optional')"
              :error="chainFields[`routes.${index}.temperature`]?.[0] ?? null"
            />
            <BaseInput
              v-model="hop.timeout_seconds"
              type="number"
              min="0"
              max="600"
              :label="t('aiAdmin.routing.timeoutLabel')"
              :error="chainFields[`routes.${index}.timeout_seconds`]?.[0] ?? null"
            />
            <BaseInput
              v-model="hop.max_retries"
              type="number"
              min="0"
              max="10"
              :label="t('aiAdmin.routing.maxRetriesLabel')"
              :error="chainFields[`routes.${index}.max_retries`]?.[0] ?? null"
            />
          </div>
        </li>
      </ol>

      <div class="mt-4">
        <BaseButton v-if="canManage" variant="secondary" :icon="Plus" @click="addHop">
          {{ t('aiAdmin.routing.addHop') }}
        </BaseButton>
      </div>

      <template #footer>
        <BaseButton variant="ghost" @click="chainOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" :disabled="!canManage" @click="saveChain">
          {{ t('aiAdmin.routing.saveChain') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
