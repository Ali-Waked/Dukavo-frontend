<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  Bot,
  CircleDollarSign,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  createAiProviderModel,
  deleteAiProviderModel,
  discoverAiProviderModels,
  fetchAiProviderCatalog,
  fetchAiProviderModels,
  fetchAiProviders,
  registerAiProvider,
  revokeAiProviderCredential,
  storeAiProviderCredential,
  testAiProviderConnection,
  updateAiProvider,
  updateAiProviderModel,
} from '@/services/aiAdminService'
import { fetchPlatformAiStatus, invalidateAiStatus } from '@/services/aiStatusService'
import type {
  AiConnectionTestResult,
  AiPlatformStatus,
  AiProvider,
  AiProviderCatalogEntry,
  AiProviderCredential,
  AiProviderModel,
  AiProviderState,
  AiRegisteredCatalogEntry,
} from '@/types/aiAdmin'
import { formatCurrency, formatDateTime } from '@/utils/format'

/**
 * Platform AI providers.
 *
 * Registers providers from the driver catalogue, holds their platform
 * credentials (written once, read back masked only), declares the models
 * each provider offers, and runs a live reachability check. A provider row
 * is never deleted — it is disabled — because routing and credentials
 * reference it.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_admin.manage'))
const canRotate = computed(() => auth.can('ai_admin.rotate'))

const tab = ref('providers')
const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)

const providers = ref<AiProvider[]>([])
const catalog = ref<AiRegisteredCatalogEntry[]>([])
const status = ref<AiPlatformStatus | null>(null)

/** Backend-derived provider states, keyed by provider id. */
const providerState = computed<Record<number, AiProviderState>>(() => {
  const map: Record<number, AiProviderState> = {}

  for (const provider of status.value?.providers ?? []) {
    map[provider.id] = provider.state
  }

  return map
})

function providerStateTone(state: AiProviderState | undefined): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  if (state === 'active') return 'success'
  if (state === 'not_verified') return 'info'
  if (state === 'rate_limited' || state === 'temporarily_unavailable') return 'warning'
  if (state === 'connection_failed' || state === 'configuration_error') return 'danger'

  return 'neutral'
}

function providerStateLabel(state: AiProviderState | undefined): string {
  return state ? t(`aiAdmin.providerState.${state}`) : t('aiAdmin.health.unknown')
}

const tabs = computed<TabItem[]>(() => [
  { key: 'providers', label: t('aiAdmin.providers.tabProviders'), count: providers.value.length },
  { key: 'models', label: t('aiAdmin.providers.tabModels') },
  { key: 'catalogue', label: t('aiAdmin.providers.tabCatalogue'), count: catalog.value.length },
])

const CAPABILITY_OPTIONS = [
  'text_completion',
  'structured_output',
  'native_schema',
  'tool_calls',
  'image_input',
  'audio_transcription',
] as const

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/* ------------------------------------------------------------------- load */

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [providerPage, catalogEntries, platformStatus] = await Promise.all([
      fetchAiProviders(),
      fetchAiProviderCatalog(),
      fetchPlatformAiStatus(true),
    ])
    providers.value = providerPage.data
    catalog.value = catalogEntries
    status.value = platformStatus
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

/** Re-read the derived provider states after a write that can change them. */
async function refreshStatus(force = false): Promise<void> {
  if (force) invalidateAiStatus()

  try {
    status.value = await fetchPlatformAiStatus(force)
  } catch {
    // The write succeeded; a stale badge is better than a failed mutation.
  }
}

function selectTab(key: string): void {
  tab.value = key
}

/* ---------------------------------------------------------------- provider */

const togglingProvider = ref<number | null>(null)

async function toggleProvider(provider: AiProvider): Promise<void> {
  if (!canManage.value || togglingProvider.value !== null) return

  togglingProvider.value = provider.id
  const next = !provider.enabled

  try {
    const updated = await updateAiProvider(provider.id, { enabled: next })
    provider.enabled = updated.enabled
    toast.success(
      next
        ? t('aiAdmin.provider.enabledToast', { name: provider.name })
        : t('aiAdmin.provider.disabledToast', { name: provider.name }),
    )
    await refreshStatus(true)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    togglingProvider.value = null
  }
}

const providerOpen = ref(false)
const editingProvider = ref<AiProvider | null>(null)
const providerError = ref<string | null>(null)
const providerFields = ref<Record<string, string[]>>({})

const providerForm = reactive({
  name: '',
  priority: '0',
  notes: '',
})

function openProvider(provider: AiProvider): void {
  editingProvider.value = provider
  providerError.value = null
  providerFields.value = {}
  providerForm.name = provider.name
  providerForm.priority = String(provider.priority)
  providerForm.notes = provider.notes ?? ''
  providerOpen.value = true
}

async function saveProvider(): Promise<void> {
  if (!editingProvider.value || saving.value) return

  providerError.value = null
  providerFields.value = {}

  if (providerForm.name.trim() === '') {
    providerFields.value = { name: [t('aiAdmin.provider.nameRequired')] }
    return
  }

  saving.value = true

  try {
    const updated = await updateAiProvider(editingProvider.value.id, {
      name: providerForm.name.trim(),
      priority: Number(providerForm.priority) || 0,
      notes: providerForm.notes.trim() || null,
    })

    Object.assign(editingProvider.value, {
      name: updated.name,
      priority: updated.priority,
      notes: updated.notes,
    })

    providerOpen.value = false
    toast.success(t('aiAdmin.provider.updated'))
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      providerFields.value = caught.fields ?? {}
      providerError.value = caught.message
    } else {
      providerError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* -------------------------------------------------------------- credential */

const credentialOpen = ref(false)
const credentialProvider = ref<AiProvider | null>(null)
const credentialError = ref<string | null>(null)
const credentialFields = ref<Record<string, string[]>>({})

const credentialForm = reactive({
  api_key: '',
  base_url: '',
  model: '',
})

function openCredential(provider: AiProvider): void {
  credentialProvider.value = provider
  credentialError.value = null
  credentialFields.value = {}
  credentialForm.api_key = ''
  credentialForm.base_url = provider.platform_credential?.base_url ?? ''
  credentialForm.model = provider.platform_credential?.model ?? provider.configuration.model ?? ''
  credentialOpen.value = true
}

async function saveCredential(): Promise<void> {
  if (!credentialProvider.value || saving.value) return

  credentialError.value = null
  credentialFields.value = {}

  if (credentialForm.api_key.trim().length < 8) {
    credentialFields.value = { api_key: [t('aiAdmin.credential.keyRequired')] }
    return
  }

  saving.value = true

  try {
    const credential = await storeAiProviderCredential(credentialProvider.value.id, {
      api_key: credentialForm.api_key.trim(),
      base_url: credentialForm.base_url.trim() || null,
      model: credentialForm.model.trim() || null,
    })

    credentialProvider.value.platform_credential = credential
    credentialOpen.value = false
    toast.success(t('aiAdmin.credential.stored'))
    void refreshProvider(credentialProvider.value.id)
    void refreshStatus(true)
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      credentialFields.value = caught.fields ?? {}
      credentialError.value = caught.message
    } else {
      credentialError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

const pendingRevoke = ref<{ provider: AiProvider; credential: AiProviderCredential } | null>(null)
const revoking = ref(false)

function askRevoke(provider: AiProvider, credential: AiProviderCredential): void {
  pendingRevoke.value = { provider, credential }
}

async function confirmRevoke(): Promise<void> {
  const target = pendingRevoke.value
  if (!target || revoking.value) return

  revoking.value = true

  try {
    await revokeAiProviderCredential(target.provider.id, target.credential.id)
    pendingRevoke.value = null
    toast.success(t('aiAdmin.credential.revoked'))
    await refreshProvider(target.provider.id)
    void refreshStatus(true)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    revoking.value = false
  }
}

async function refreshProvider(providerId: number): Promise<void> {
  try {
    const page = await fetchAiProviders()
    const updated = page.data.find((candidate) => candidate.id === providerId)

    if (updated) {
      const index = providers.value.findIndex((candidate) => candidate.id === providerId)
      if (index !== -1) providers.value[index] = updated
    }
  } catch {
    // The refresh is cosmetic; the write already succeeded.
  }
}

/* ----------------------------------------------------------- test-connection */

const testing = ref<number | null>(null)
const testResults = ref<Record<number, AiConnectionTestResult>>({})

async function runTest(provider: AiProvider): Promise<void> {
  if (!canRotate.value || testing.value !== null) return

  testing.value = provider.id

  try {
    const response = await testAiProviderConnection(provider.id)
    const result = response.result
    testResults.value[provider.id] = result

    if (result.ok) {
      toast.success(t('aiAdmin.test.okToast', { name: provider.name, latency: result.latency_ms }))
    } else {
      toast.warning(t('aiAdmin.test.failedToast', { name: provider.name }))
    }

    void refreshProvider(provider.id)
    void refreshStatus(true)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    testing.value = null
  }
}

/**
 * The last connection check for a provider, shaped for the row footer. Record
 * element access cannot be narrowed inside `v-if`, so the null handling lives
 * here instead of the template.
 */
function providerTestOutcome(id: number): { ok: boolean; message: string; detail: string | null } | null {
  const result = testResults.value[id]
  if (!result) return null

  const detail: string[] = []

  if (result.model) {
    detail.push(t('aiAdmin.test.modelUsed', { model: result.model }))
  }

  if (typeof result.models_count === 'number') {
    detail.push(t('aiAdmin.test.modelsCount', { count: result.models_count }))
  }

  if (result.checked_at) {
    detail.push(t('aiAdmin.test.checkedAt', { at: formatDateTime(result.checked_at) }))
  }

  if (result.ok) {
    return {
      ok: true,
      message: t('aiAdmin.test.ok', { status: result.status, latency: result.latency_ms }),
      detail: detail.length > 0 ? detail.join(' · ') : null,
    }
  }

  if (result.status > 0) {
    detail.unshift(t('aiAdmin.test.httpStatus', { status: result.status }))
  }

  return {
    ok: false,
    message: t('aiAdmin.test.failed', {
      reason: t(`aiAdmin.test.reason.${result.reason ?? 'unknown'}`),
    }),
    detail: detail.length > 0 ? detail.join(' · ') : null,
  }
}

/* ---------------------------------------------------------------- register */

const registerOpen = ref(false)
const registerError = ref<string | null>(null)
const registerFields = ref<Record<string, string[]>>({})
const registerEntry = ref<AiProviderCatalogEntry | null>(null)

const registerForm = reactive({
  key: '',
  name: '',
  priority: '0',
  notes: '',
})

const registerable = computed(() => catalog.value.filter((entry) => !entry.registered))

const registerOptions = computed(() =>
  registerable.value.map((entry) => ({ value: entry.key, label: entry.name })),
)

const selectedEntry = computed(() =>
  registerEntry.value ?? catalog.value.find((entry) => entry.key === registerForm.key) ?? null,
)

function openRegister(entry: AiProviderCatalogEntry | null): void {
  registerEntry.value = entry
  registerError.value = null
  registerFields.value = {}
  registerForm.key = entry?.key ?? registerable.value[0]?.key ?? ''
  registerForm.name = entry?.name ?? ''
  registerForm.priority = '0'
  registerForm.notes = entry?.notes ?? ''
  registerOpen.value = true
}

function syncRegisterDefaults(): void {
  const entry = catalog.value.find((candidate) => candidate.key === registerForm.key)

  if (entry) {
    registerEntry.value = entry
    registerForm.name = entry.name
    registerForm.notes = entry.notes
  }
}

async function saveRegister(): Promise<void> {
  if (registerForm.key === '' || saving.value) return

  saving.value = true
  registerError.value = null
  registerFields.value = {}

  try {
    await registerAiProvider({
      key: registerForm.key,
      name: registerForm.name.trim() || undefined,
      priority: Number(registerForm.priority) || 0,
      notes: registerForm.notes.trim() || null,
    })

    registerOpen.value = false
    toast.success(t('aiAdmin.provider.registered'))
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      registerFields.value = caught.fields ?? {}
      registerError.value = caught.message
    } else {
      registerError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------------------ models */

const modelProviderKey = ref('')
const modelLoading = ref(false)
const models = ref<AiProviderModel[]>([])

const providerOptions = computed(() =>
  providers.value.map((provider) => ({ value: String(provider.id), label: provider.name })),
)

const modelProvider = computed(() =>
  providers.value.find((provider) => String(provider.id) === modelProviderKey.value) ?? null,
)

async function loadModels(): Promise<void> {
  if (modelProviderKey.value === '') {
    models.value = []
    return
  }

  modelLoading.value = true

  try {
    const page = await fetchAiProviderModels(Number(modelProviderKey.value))
    models.value = page.data
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    modelLoading.value = false
  }
}

function selectModelProvider(value: string): void {
  modelProviderKey.value = value
  void loadModels()
}

const discovering = ref(false)

/**
 * Ask the provider what it currently serves and reconcile the local list.
 *
 * The server keeps operator-entered prices and capabilities, adds identifiers
 * it has never seen and marks retired ones inactive; this only re-reads the
 * reconciled rows so the tab shows the result immediately.
 */
async function refreshModelsFromProvider(): Promise<void> {
  if (!modelProvider.value || discovering.value) return

  discovering.value = true

  try {
    const response = await discoverAiProviderModels(modelProvider.value.id)
    models.value = response.models

    toast.success(
      t('aiAdmin.models.discovered', {
        count: response.summary.discovered,
        created: response.summary.created,
        deactivated: response.summary.deactivated,
      }),
    )

    void refreshProvider(modelProvider.value.id)
    void refreshStatus(true)
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    discovering.value = false
  }
}

const modelOpen = ref(false)
const editingModel = ref<AiProviderModel | null>(null)
const modelError = ref<string | null>(null)
const modelFields = ref<Record<string, string[]>>({})

const modelForm = reactive({
  key: '',
  display_name: '',
  capabilities: [] as string[],
  is_active: true,
  is_default: false,
  input_price: '',
  output_price: '',
  context_window: '',
  notes: '',
})

const capabilityOptions = computed(() =>
  CAPABILITY_OPTIONS.map((capability) => ({
    value: capability,
    label: t(`aiAdmin.capability.${capability}`),
  })),
)

function toggleCapability(capability: string): void {
  const index = modelForm.capabilities.indexOf(capability)

  if (index === -1) {
    modelForm.capabilities.push(capability)
  } else {
    modelForm.capabilities.splice(index, 1)
  }
}

function openModel(model: AiProviderModel | null): void {
  if (!modelProvider.value) return

  editingModel.value = model
  modelError.value = null
  modelFields.value = {}
  modelForm.key = model?.key ?? ''
  modelForm.display_name = model?.display_name ?? ''
  modelForm.capabilities = model ? [...model.capabilities] : ['text_completion']
  modelForm.is_active = model?.is_active ?? true
  modelForm.is_default = model?.is_default ?? false
  modelForm.input_price = model?.input_price !== null && model?.input_price !== undefined ? String(model.input_price) : ''
  modelForm.output_price = model?.output_price !== null && model?.output_price !== undefined ? String(model.output_price) : ''
  modelForm.context_window = model?.context_window !== null && model?.context_window !== undefined ? String(model.context_window) : ''
  modelForm.notes = model?.notes ?? ''
  modelOpen.value = true
}

async function saveModel(): Promise<void> {
  if (!modelProvider.value || saving.value) return

  modelError.value = null
  modelFields.value = {}

  if (modelForm.display_name.trim() === '') {
    modelFields.value = { display_name: [t('aiAdmin.models.displayNameRequired')] }
    return
  }

  if (modelForm.capabilities.length === 0) {
    modelFields.value = { capabilities: [t('aiAdmin.models.capabilitiesRequired')] }
    return
  }

  saving.value = true

  const payload = {
    display_name: modelForm.display_name.trim(),
    capabilities: modelForm.capabilities,
    is_active: modelForm.is_active,
    is_default: modelForm.is_default,
    input_price: modelForm.input_price.trim() === '' ? null : Number(modelForm.input_price),
    output_price: modelForm.output_price.trim() === '' ? null : Number(modelForm.output_price),
    context_window: modelForm.context_window.trim() === '' ? null : Number(modelForm.context_window),
    notes: modelForm.notes.trim() || null,
  }

  try {
    if (editingModel.value) {
      await updateAiProviderModel(editingModel.value.id, payload)
      toast.success(t('aiAdmin.models.updated'))
    } else {
      await createAiProviderModel(modelProvider.value.id, {
        ...payload,
        key: modelForm.key.trim(),
      })
      toast.success(t('aiAdmin.models.created'))
    }

    modelOpen.value = false
    await loadModels()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      modelFields.value = caught.fields ?? {}
      modelError.value = caught.message
    } else {
      modelError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

const pendingModelDelete = ref<AiProviderModel | null>(null)
const deletingModel = ref(false)

async function confirmDeleteModel(): Promise<void> {
  if (!pendingModelDelete.value || deletingModel.value) return

  deletingModel.value = true

  try {
    await deleteAiProviderModel(pendingModelDelete.value.id)
    pendingModelDelete.value = null
    toast.success(t('aiAdmin.models.deleted'))
    await loadModels()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    deletingModel.value = false
  }
}

onMounted(() => {
  void load().then(() => {
    const firstProvider = providers.value[0]
    if (firstProvider && modelProviderKey.value === '') {
      modelProviderKey.value = String(firstProvider.id)
    }
  })
})
</script>

<template>
  <div>
    <PageHeader :title="t('aiAdmin.providers.title')" :description="t('aiAdmin.providers.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('shop.common.retry') }}
        </BaseButton>
        <BaseButton v-if="canManage && registerable.length > 0" :icon="Plus" @click="openRegister(null)">
          {{ t('aiAdmin.provider.register') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" class="mb-4">
      {{ t('aiAdmin.providers.securityNote') }}
    </BaseAlert>

    <BaseTabs :tabs="tabs" :model-value="tab" @update:model-value="selectTab" />

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-20" />
      <BaseSkeleton block height="h-20" />
      <BaseSkeleton block height="h-20" />
    </div>

    <template v-else>
      <!-- Providers -->
      <section v-if="tab === 'providers'" class="mt-4 space-y-4">
        <BaseEmptyState
          v-if="providers.length === 0"
          :icon="Bot"
          :title="t('aiAdmin.providers.emptyTitle')"
          :description="t('aiAdmin.providers.emptyBody')"
          class="surface"
        >
          <template v-if="canManage" #action>
            <BaseButton :icon="Plus" @click="openRegister(null)">{{ t('aiAdmin.provider.register') }}</BaseButton>
          </template>
        </BaseEmptyState>

        <article v-for="provider in providers" :key="provider.id" class="surface space-y-4 p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
                {{ provider.name }}
                <BaseBadge :tone="provider.enabled ? 'success' : 'neutral'" dot>
                  {{ provider.enabled ? t('aiAdmin.provider.enabled') : t('aiAdmin.provider.disabled') }}
                </BaseBadge>
                <BaseBadge v-if="providerState[provider.id]" :tone="providerStateTone(providerState[provider.id])" dot>
                  {{ providerStateLabel(providerState[provider.id]) }}
                </BaseBadge>
                <BaseBadge v-else-if="provider.health" :tone="provider.health.state === 'healthy' ? 'success' : provider.health.state === 'degraded' ? 'warning' : 'danger'">
                  {{ t(`aiAdmin.health.${provider.health.state}`) }}
                </BaseBadge>
                <BaseBadge v-if="provider.platform_credential" tone="info">
                  {{ t('aiAdmin.source.platform') }}
                </BaseBadge>
                <BaseBadge v-else-if="provider.configuration.source === 'environment'" tone="neutral">
                  {{ t('aiAdmin.source.environment') }}
                </BaseBadge>
                <BaseBadge v-else tone="warning">{{ t('aiAdmin.source.none') }}</BaseBadge>
              </p>
              <p class="mt-1 text-caption text-muted">
                <span class="font-mono" dir="ltr">{{ provider.key }}</span>
                <template v-if="provider.configuration.model">
                  · <span class="font-mono" dir="ltr">{{ provider.configuration.model }}</span>
                </template>
                · {{ t('aiAdmin.provider.priority', { priority: provider.priority }) }}
                · {{ t('aiAdmin.provider.modelsCount', { count: provider.models_count ?? 0 }) }}
                · {{ t('aiAdmin.provider.routesCount', { count: provider.routes_count ?? 0 }) }}
              </p>
              <p v-if="provider.notes" class="mt-1 max-w-2xl text-caption text-muted">{{ provider.notes }}</p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <BaseButton
                v-if="canRotate"
                variant="secondary"
                size="sm"
                :icon="ShieldCheck"
                :loading="testing === provider.id"
                @click="runTest(provider)"
              >
                {{ t('aiAdmin.test.button') }}
              </BaseButton>
              <BaseButton
                v-if="canRotate"
                variant="secondary"
                size="sm"
                :icon="KeyRound"
                @click="openCredential(provider)"
              >
                {{ t('aiAdmin.credential.button') }}
              </BaseButton>
              <BaseButton
                v-if="canManage"
                variant="secondary"
                size="sm"
                :icon="Pencil"
                @click="openProvider(provider)"
              >
                {{ t('action.edit') }}
              </BaseButton>
              <BaseSwitch
                v-if="canManage"
                :model-value="provider.enabled"
                :disabled="togglingProvider === provider.id"
                :aria-label="t('aiAdmin.provider.toggle', { name: provider.name })"
                @update:model-value="toggleProvider(provider)"
              />
            </div>
          </div>

          <div v-if="providerTestOutcome(provider.id)" class="text-caption">
            <p :class="providerTestOutcome(provider.id)?.ok ? 'text-success-ink' : 'text-danger-ink'">
              {{ providerTestOutcome(provider.id)?.message }}
            </p>
            <p v-if="providerTestOutcome(provider.id)?.detail" class="mt-0.5 text-muted">
              {{ providerTestOutcome(provider.id)?.detail }}
            </p>
          </div>

          <dl v-if="provider.platform_credential" class="grid gap-2 border-t border-line pt-4 text-caption sm:grid-cols-3">
            <div>
              <dt class="text-muted">{{ t('aiAdmin.credential.maskedKey') }}</dt>
              <dd class="font-mono text-ink" dir="ltr">{{ provider.platform_credential.masked_key }}</dd>
            </div>
            <div>
              <dt class="text-muted">{{ t('aiAdmin.credential.lastChecked') }}</dt>
              <dd>
                <template v-if="provider.platform_credential.last_checked_at">
                  {{ formatDateTime(provider.platform_credential.last_checked_at) }}
                </template>
                <template v-else>{{ t('aiAdmin.credential.neverChecked') }}</template>
              </dd>
            </div>
            <div>
              <dt class="text-muted">{{ t('aiAdmin.credential.status') }}</dt>
              <dd>{{ provider.platform_credential.last_check_status ?? t('aiAdmin.credential.notTested') }}</dd>
            </div>
          </dl>
        </article>
      </section>

      <!-- Models -->
      <section v-else-if="tab === 'models'" class="mt-4 space-y-4">
        <p class="max-w-2xl text-sm text-muted">{{ t('aiAdmin.models.hint') }}</p>

        <BaseEmptyState
          v-if="providers.length === 0"
          :icon="Bot"
          :title="t('aiAdmin.providers.emptyTitle')"
          :description="t('aiAdmin.providers.emptyBody')"
          class="surface"
        />

        <template v-else>
          <div class="flex flex-wrap items-end justify-between gap-3">
            <BaseSelect
              :model-value="modelProviderKey"
              :options="providerOptions"
              :label="t('aiAdmin.models.providerLabel')"
              class="w-full max-w-xs"
              @update:model-value="selectModelProvider"
            />

            <div class="flex flex-wrap items-center gap-2">
              <BaseButton
                v-if="canManage && modelProviderKey !== ''"
                variant="secondary"
                :icon="RefreshCw"
                :loading="discovering"
                @click="refreshModelsFromProvider"
              >
                {{ t('aiAdmin.models.refresh') }}
              </BaseButton>

              <BaseButton
                v-if="canManage && modelProviderKey !== ''"
                :icon="Plus"
                @click="openModel(null)"
              >
                {{ t('aiAdmin.models.add') }}
              </BaseButton>
            </div>
          </div>

          <div v-if="modelLoading" class="space-y-3">
            <BaseSkeleton block height="h-16" />
            <BaseSkeleton block height="h-16" />
          </div>

          <BaseEmptyState
            v-else-if="models.length === 0"
            :icon="Sparkles"
            :title="t('aiAdmin.models.emptyTitle')"
            :description="t('aiAdmin.models.emptyBody')"
            class="surface"
            compact
          >
            <template v-if="canManage" #action>
              <BaseButton :icon="Plus" @click="openModel(null)">{{ t('aiAdmin.models.add') }}</BaseButton>
            </template>
          </BaseEmptyState>

          <ul v-else class="divide-y divide-line rounded-lg border border-line">
            <li v-for="model in models" :key="model.id" class="flex flex-wrap items-center gap-3 p-4">
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                  {{ model.display_name }}
                  <BaseBadge v-if="model.is_active" tone="success">{{ t('aiAdmin.models.active') }}</BaseBadge>
                  <BaseBadge v-else tone="neutral">{{ t('aiAdmin.models.inactive') }}</BaseBadge>
                  <BaseBadge v-if="model.is_default" tone="brand">{{ t('aiAdmin.models.default') }}</BaseBadge>
                </p>
                <p class="mt-0.5 text-caption text-muted">
                  <span class="font-mono" dir="ltr">{{ model.key }}</span>
                  · {{ model.capabilities.map((capability) => t(`aiAdmin.capability.${capability}`)).join(' · ') }}
                </p>
                <p class="mt-0.5 text-caption text-muted">
                  <template v-if="model.input_price !== null || model.output_price !== null">
                    {{ t('aiAdmin.models.pricing', {
                      input: formatCurrency(model.input_price, 'USD'),
                      output: formatCurrency(model.output_price, 'USD'),
                    }) }}
                    <template v-if="model.context_window !== null">
                      · {{ t('aiAdmin.models.contextWindow', { tokens: model.context_window }) }}
                    </template>
                  </template>
                  <template v-else>{{ t('aiAdmin.models.noPricing') }}</template>
                </p>
              </div>

              <div v-if="canManage" class="flex items-center gap-2">
                <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="openModel(model)">
                  {{ t('action.edit') }}
                </BaseButton>
                <BaseButton
                  variant="ghost"
                  size="sm"
                  :icon="Trash2"
                  :aria-label="t('aiAdmin.models.delete', { name: model.display_name })"
                  @click="pendingModelDelete = model"
                />
              </div>
            </li>
          </ul>
        </template>
      </section>

      <!-- Catalogue -->
      <section v-else class="mt-4 space-y-4">
        <p class="max-w-2xl text-sm text-muted">{{ t('aiAdmin.providers.catalogueHint') }}</p>

        <BaseEmptyState
          v-if="catalog.length === 0"
          :icon="Bot"
          :title="t('aiAdmin.providers.emptyCatalogueTitle')"
          :description="t('aiAdmin.providers.emptyCatalogueBody')"
          class="surface"
        />

        <ul v-else class="grid gap-3 lg:grid-cols-2">
          <li v-for="entry in catalog" :key="entry.key" class="surface p-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
                  {{ entry.name }}
                  <BaseBadge v-if="entry.registered" tone="success">{{ t('aiAdmin.catalogue.registered') }}</BaseBadge>
                  <BaseBadge v-else tone="neutral">{{ t('aiAdmin.catalogue.available') }}</BaseBadge>
                </p>
                <p class="mt-1 text-caption text-muted">
                  <span class="font-mono" dir="ltr">{{ entry.key }}</span>
                  · <span class="font-mono" dir="ltr">{{ entry.default_model }}</span>
                </p>
                <p class="mt-1 text-caption text-muted">{{ t('aiAdmin.overview.catalogNote', { variable: entry.environment_key }) }}</p>
                <p v-if="entry.notes" class="mt-1 max-w-md text-caption text-muted">{{ entry.notes }}</p>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  <span
                    v-for="capability in entry.capabilities"
                    :key="capability"
                    class="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-caption text-muted"
                  >
                    {{ t(`aiAdmin.capability.${capability}`) }}
                  </span>
                </div>
              </div>

              <BaseButton
                v-if="canManage && !entry.registered"
                size="sm"
                :icon="Plus"
                @click="openRegister(entry)"
              >
                {{ t('aiAdmin.provider.register') }}
              </BaseButton>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <!-- Edit provider -->
    <BaseModal
      v-if="editingProvider"
      :open="providerOpen"
      :title="t('aiAdmin.provider.editTitle', { name: editingProvider.name })"
      :description="t('aiAdmin.provider.editDescription')"
      @close="providerOpen = false"
    >
      <BaseAlert v-if="providerError" tone="danger" class="mb-4">{{ providerError }}</BaseAlert>

      <form class="space-y-4" @submit.prevent="saveProvider">
        <BaseInput
          v-model="providerForm.name"
          :label="t('common.name')"
          :error="providerFields.name?.[0] ?? null"
          required
        />
        <BaseInput
          v-model="providerForm.priority"
          type="number"
          min="0"
          max="10000"
          :label="t('aiAdmin.provider.priorityLabel')"
          :hint="t('aiAdmin.provider.priorityHint')"
          :error="providerFields.priority?.[0] ?? null"
        />
        <BaseTextarea
          v-model="providerForm.notes"
          :label="t('common.notes')"
          :hint="t('aiAdmin.provider.notesHint')"
          :error="providerFields.notes?.[0] ?? null"
        />
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="providerOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="saveProvider">{{ t('action.saveChanges') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Platform credential -->
    <BaseModal
      v-if="credentialProvider"
      :open="credentialOpen"
      :title="t('aiAdmin.credential.title', { name: credentialProvider.name })"
      :description="t('aiAdmin.credential.description')"
      @close="credentialOpen = false"
    >
      <BaseAlert v-if="credentialError" tone="danger" class="mb-4">{{ credentialError }}</BaseAlert>

      <BaseAlert v-if="credentialProvider.platform_credential" tone="info" class="mb-4">
        {{ t('aiAdmin.credential.currentKey', { masked: credentialProvider.platform_credential.masked_key }) }}
      </BaseAlert>

      <form class="space-y-4" @submit.prevent="saveCredential">
        <BaseInput
          v-model="credentialForm.api_key"
          type="password"
          autocomplete="new-password"
          :label="t('aiAdmin.credential.apiKeyLabel')"
          :hint="t('aiAdmin.credential.apiKeyHint')"
          :error="credentialFields.api_key?.[0] ?? null"
          required
        />
        <BaseInput
          v-model="credentialForm.base_url"
          type="url"
          :label="t('aiAdmin.credential.baseUrlLabel')"
          :hint="t('aiAdmin.credential.baseUrlHint')"
          :error="credentialFields.base_url?.[0] ?? null"
        />
        <BaseInput
          v-model="credentialForm.model"
          :label="t('aiAdmin.credential.modelLabel')"
          :hint="t('aiAdmin.credential.modelHint')"
          :error="credentialFields.model?.[0] ?? null"
        />
      </form>

      <template #footer>
        <BaseButton
          v-if="credentialProvider.platform_credential && credentialProvider.platform_credential.revoked_at === null"
          variant="danger"
          :disabled="saving"
          @click="askRevoke(credentialProvider, credentialProvider.platform_credential)"
        >
          {{ t('aiAdmin.credential.revoke') }}
        </BaseButton>
        <div class="flex-1" />
        <BaseButton variant="ghost" @click="credentialOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="saveCredential">{{ t('aiAdmin.credential.save') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Revoke credential confirm -->
    <BaseModal
      :open="pendingRevoke !== null"
      :title="t('aiAdmin.credential.revokeTitle')"
      :description="t('aiAdmin.credential.revokeDescription')"
      size="sm"
      @close="pendingRevoke = null"
    >
      <p class="text-sm text-muted">
        {{
          t('aiAdmin.credential.revokeBody', {
            masked: pendingRevoke?.credential.masked_key ?? '',
            name: pendingRevoke?.provider.name ?? '',
          })
        }}
      </p>

      <template #footer>
        <BaseButton variant="ghost" @click="pendingRevoke = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="revoking" @click="confirmRevoke">
          {{ t('aiAdmin.credential.revokeConfirm') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Register provider -->
    <BaseModal
      :open="registerOpen"
      :title="t('aiAdmin.provider.registerTitle')"
      :description="t('aiAdmin.provider.registerDescription')"
      @close="registerOpen = false"
    >
      <BaseAlert v-if="registerError" tone="danger" class="mb-4">{{ registerError }}</BaseAlert>

      <div v-if="selectedEntry" class="mb-4 rounded-lg border border-line bg-surface-2 p-3 text-caption text-muted">
        <p><span class="font-mono" dir="ltr">{{ selectedEntry.key }}</span> · {{ selectedEntry.name }}</p>
        <p class="mt-1">
          {{ t('aiAdmin.providers.defaultModel', { model: selectedEntry.default_model }) }}
          · {{ t('aiAdmin.overview.catalogNote', { variable: selectedEntry.environment_key }) }}
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="saveRegister">
        <BaseSelect
          v-model="registerForm.key"
          :options="registerOptions"
          :label="t('aiAdmin.provider.driverLabel')"
          :hint="t('aiAdmin.provider.driverHint')"
          :error="registerFields.key?.[0] ?? null"
          @update:model-value="syncRegisterDefaults"
        />
        <BaseInput
          v-model="registerForm.name"
          :label="t('common.name')"
          :error="registerFields.name?.[0] ?? null"
        />
        <BaseInput
          v-model="registerForm.priority"
          type="number"
          min="0"
          max="10000"
          :label="t('aiAdmin.provider.priorityLabel')"
          :hint="t('aiAdmin.provider.priorityHint')"
          :error="registerFields.priority?.[0] ?? null"
        />
        <BaseTextarea
          v-model="registerForm.notes"
          :label="t('common.notes')"
          :hint="t('aiAdmin.provider.notesHint')"
          :error="registerFields.notes?.[0] ?? null"
        />
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="registerOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="saveRegister">{{ t('aiAdmin.provider.register') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Model editor -->
    <BaseModal
      :open="modelOpen"
      :title="editingModel ? t('aiAdmin.models.editTitle', { name: editingModel.display_name }) : t('aiAdmin.models.addTitle')"
      :description="t('aiAdmin.models.editDescription')"
      size="lg"
      @close="modelOpen = false"
    >
      <BaseAlert v-if="modelError" tone="danger" class="mb-4">{{ modelError }}</BaseAlert>

      <form class="space-y-4" @submit.prevent="saveModel">
        <BaseInput
          v-if="!editingModel"
          v-model="modelForm.key"
          :label="t('aiAdmin.models.keyLabel')"
          :hint="t('aiAdmin.models.keyHint')"
          :error="modelFields.key?.[0] ?? null"
          required
        />
        <BaseInput
          v-model="modelForm.display_name"
          :label="t('aiAdmin.models.displayNameLabel')"
          :error="modelFields.display_name?.[0] ?? null"
          required
        />

        <fieldset class="space-y-2">
          <legend class="text-sm font-medium text-ink">{{ t('aiAdmin.models.capabilitiesLabel') }}</legend>
          <p class="text-small text-muted">{{ t('aiAdmin.models.capabilitiesHint') }}</p>
          <div class="grid gap-2 sm:grid-cols-2">
            <BaseCheckbox
              v-for="option in capabilityOptions"
              :key="option.value"
              :model-value="modelForm.capabilities.includes(option.value)"
              :label="option.label"
              @update:model-value="toggleCapability(option.value)"
            />
          </div>
          <p v-if="modelFields.capabilities?.[0]" class="text-small text-danger-ink" role="alert">
            {{ modelFields.capabilities[0] }}
          </p>
        </fieldset>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="modelForm.input_price"
            type="number"
            min="0"
            step="0.0001"
            :label="t('aiAdmin.models.inputPriceLabel')"
            :hint="t('aiAdmin.models.priceHint')"
            :error="modelFields.input_price?.[0] ?? null"
          />
          <BaseInput
            v-model="modelForm.output_price"
            type="number"
            min="0"
            step="0.0001"
            :label="t('aiAdmin.models.outputPriceLabel')"
            :hint="t('aiAdmin.models.priceHint')"
            :error="modelFields.output_price?.[0] ?? null"
          />
          <BaseInput
            v-model="modelForm.context_window"
            type="number"
            min="0"
            :label="t('aiAdmin.models.contextWindowLabel')"
            :error="modelFields.context_window?.[0] ?? null"
          />
          <div class="space-y-3 pt-1">
            <BaseSwitch v-model="modelForm.is_active" :label="t('aiAdmin.models.activeLabel')" />
            <BaseSwitch v-model="modelForm.is_default" :label="t('aiAdmin.models.defaultLabel')" />
          </div>
        </div>

        <BaseTextarea
          v-model="modelForm.notes"
          :label="t('common.notes')"
          :error="modelFields.notes?.[0] ?? null"
        />
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="modelOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="saveModel">
          {{ editingModel ? t('action.saveChanges') : t('aiAdmin.models.add') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Delete model confirm -->
    <BaseModal
      :open="pendingModelDelete !== null"
      :title="t('aiAdmin.models.deleteTitle')"
      :description="t('aiAdmin.models.deleteDescription')"
      size="sm"
      @close="pendingModelDelete = null"
    >
      <p class="text-sm text-muted">
        {{ t('aiAdmin.models.deleteBody', { name: pendingModelDelete?.display_name ?? '' }) }}
      </p>

      <template #footer>
        <BaseButton variant="ghost" @click="pendingModelDelete = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="deletingModel" @click="confirmDeleteModel">
          {{ t('action.delete') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
