<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  Activity,
  CircleDollarSign,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import StatCard from '@/components/ui/StatCard.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchTenantAiCredentials,
  fetchTenantAiSettings,
  fetchTenantAiUsage,
  revokeTenantAiCredential,
  storeTenantAiCredential,
  testTenantAiCredential,
  updateTenantAiSettings,
} from '@/services/aiSettingsService'
import { fetchTenantAiStatus, invalidateAiStatus } from '@/services/aiStatusService'
import type {
  AiConnectionTestResult,
  AiProviderCredential,
  TenantAiCredentialOverview,
  TenantAiSettings,
  TenantAiStatus,
  TenantAiUsage,
} from '@/types/aiAdmin'
import { formatCurrency, formatDateTime, formatNumber } from '@/utils/format'

/**
 * The workspace's AI settings.
 *
 * Three things and nothing else: which AI features run here, the workspace's
 * consumption, and — only while the platform has enabled bring-your-own-key —
 * the workspace's own provider keys. Every switch here can only narrow what
 * the platform allows, never widen it.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_settings.manage'))

const tab = ref('features')
const settings = ref<TenantAiSettings | null>(null)
const status = ref<TenantAiStatus | null>(null)
const credentials = ref<TenantAiCredentialOverview | null>(null)
const usage = ref<TenantAiUsage | null>(null)

const settingsLoading = ref(true)
const keysLoading = ref(false)
const usageLoading = ref(false)
const settingsError = ref<string | null>(null)
const keysError = ref<string | null>(null)
const usageError = ref<string | null>(null)

const tabs = computed<TabItem[]>(() => [
  { key: 'features', label: t('aiSettings.tabFeatures') },
  { key: 'keys', label: t('aiSettings.tabKeys') },
  { key: 'usage', label: t('aiSettings.tabUsage') },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/* ---------------------------------------------------------------- settings */

async function loadSettings(): Promise<void> {
  settingsLoading.value = true
  settingsError.value = null

  try {
    // The settings payload says what is configured; the status payload says
    // whether it can actually serve. Reading both together keeps the screen
    // from claiming AI is off when the real problem is a missing provider.
    const [nextSettings, nextStatus] = await Promise.all([
      fetchTenantAiSettings(),
      fetchTenantAiStatus(true),
    ])

    settings.value = nextSettings
    status.value = nextStatus
  } catch (caught) {
    settingsError.value = errorMessage(caught)
  } finally {
    settingsLoading.value = false
  }
}

const platformControlled = computed<boolean>(() => {
  const reason = status.value?.reason ?? ''
  return reason.startsWith('platform_master_disabled')
    || reason.startsWith('platform_feature_disabled')
    || reason.startsWith('platform_tenant_suspended')
    || reason.startsWith('platform_tenant_restricted')
    || reason === 'verification_failed'
})

/**
 * The workspace only learns whether AI works here and why not — never which
 * platform provider is missing a credential. Platform-controlled restrictions
 * are explained explicitly so a merchant cannot mistake them for local settings.
 */
const statusAlert = computed<{ tone: 'warning' | 'danger' | 'info'; title: string; body: string } | null>(() => {
  const state = status.value?.state
  const reason = status.value?.reason ?? null
  if (!state || state === 'operational') return null

  if (reason === 'platform_tenant_suspended' || reason === 'platform_tenant_restricted' || reason === 'platform_master_disabled' || reason === 'platform_feature_disabled') {
    return {
      tone: 'warning',
      title: t('aiSettings.status.platformControlled.title'),
      body: reason === 'platform_tenant_suspended' || reason === 'platform_tenant_restricted'
        ? t('aiSettings.status.platformControlled.tenantBody')
        : t('aiSettings.status.platformControlled.body'),
    }
  }

  if (reason === 'subscription_restricted' || reason === 'plan_excludes_assistant') {
    return {
      tone: 'warning',
      title: t('aiSettings.status.subscription.title'),
      body: t('aiSettings.status.subscription.body'),
    }
  }

  const tone: 'warning' | 'danger' | 'info' =
    state === 'disabled' || state === 'not_configured' ? 'warning' : state === 'degraded' ? 'danger' : 'info'

  return {
    tone,
    title: t(`aiSettings.status.${state}.title`),
    body: t(`aiSettings.status.${state}.body`),
  }
})

/**
 * Tenants can only narrow their own preference. When AI is disabled or
 * controlled by the platform/subscription, local toggles must not imply the
 * tenant can override that decision.
 */
const canToggleFeatures = computed<boolean>(() => {
  if (!canManage.value) return false
  if (platformControlled.value) return false

  const state = status.value?.state
  const reason = status.value?.reason
  if (reason === 'subscription_restricted' || reason === 'plan_excludes_assistant' || reason === 'subscription_unverifiable') return false
  if (!state) return settings.value?.ai_enabled !== false

  return state === 'operational' || state === 'unverified' || state === 'tenant_disabled'
})

const togglingFeature = ref<string | null>(null)
const togglingByok = ref(false)

/**
 * A feature switch is an immediate write. The optimistic flip is reverted on
 * refusal: the platform ceiling (422) and the BYOK flag (403) both arrive as
 * errors, and leaving the switch lying about its state would be worse than
 * the toast alone.
 */
async function toggleFeature(feature: string, next: boolean): Promise<void> {
  if (!canManage.value || !settings.value || togglingFeature.value !== null) return

  togglingFeature.value = feature
  const current = settings.value.features.find((candidate) => candidate.feature === feature)
  if (!current) {
    togglingFeature.value = null
    return
  }

  const previous = current.enabled
  current.enabled = next

  try {
    const updated = await updateTenantAiSettings({ features: { [feature]: next } })
    settings.value = updated
    await refreshStatus()
    toast.success(next ? t('aiSettings.featureEnabled') : t('aiSettings.featureDisabled'))
  } catch (caught) {
    current.enabled = previous
    toast.error(errorMessage(caught))
  } finally {
    togglingFeature.value = null
  }
}

async function toggleByok(next: boolean): Promise<void> {
  if (!canManage.value || !settings.value || togglingByok.value) return

  togglingByok.value = true
  const previous = settings.value.byok.opted_in
  settings.value.byok.opted_in = next

  try {
    const updated = await updateTenantAiSettings({ byok_opt_in: next })
    settings.value = updated
    await refreshStatus()
    toast.success(next ? t('aiSettings.byokOptedIn') : t('aiSettings.byokOptedOut'))
  } catch (caught) {
    settings.value.byok.opted_in = previous
    toast.error(errorMessage(caught))
  } finally {
    togglingByok.value = false
  }
}

/** Re-read the workspace posture after a write so the banner reflects reality. */
async function refreshStatus(): Promise<void> {
  invalidateAiStatus()

  try {
    status.value = await fetchTenantAiStatus(true)
  } catch {
    // The write already succeeded; a failed status refresh must not roll it back.
  }
}

/* ------------------------------------------------------------- credentials */

const keyForm = reactive({
  provider: '',
  api_key: '',
  base_url: '',
  model: '',
})

const savingKey = ref(false)
const keyError = ref<string | null>(null)
const keyFields = ref<Record<string, string[]>>({})

const providerOptions = computed(() =>
  (credentials.value?.providers ?? []).map((provider) => ({ value: provider.key, label: provider.name })),
)

async function loadCredentials(): Promise<void> {
  keysLoading.value = true
  keysError.value = null

  try {
    credentials.value = await fetchTenantAiCredentials()
    if (keyForm.provider === '') {
      keyForm.provider = credentials.value.providers[0]?.key ?? ''
    }
  } catch (caught) {
    keysError.value = errorMessage(caught)
  } finally {
    keysLoading.value = false
  }
}

async function saveCredential(): Promise<void> {
  if (!canManage.value || savingKey.value) return

  keyError.value = null
  keyFields.value = {}

  if (keyForm.provider === '') {
    keyError.value = t('aiSettings.keys.noProviders')
    return
  }

  if (keyForm.api_key.trim().length < 8) {
    keyFields.value = { api_key: [t('aiSettings.keys.keyRequired')] }
    return
  }

  savingKey.value = true

  try {
    await storeTenantAiCredential({
      provider: keyForm.provider,
      api_key: keyForm.api_key.trim(),
      base_url: keyForm.base_url.trim() || null,
      model: keyForm.model.trim() || null,
    })

    keyForm.api_key = ''
    toast.success(t('aiSettings.keys.stored'))
    await loadCredentials()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      keyFields.value = caught.fields ?? {}
      keyError.value = caught.message
    } else {
      keyError.value = errorMessage(caught)
    }
  } finally {
    savingKey.value = false
  }
}

const testingProvider = ref<string | null>(null)
const testResults = ref<Record<string, AiConnectionTestResult>>({})

/** Exercises the workspace's own key — never the platform's. */
async function runTest(providerKey: string): Promise<void> {
  if (testingProvider.value !== null) return

  testingProvider.value = providerKey

  try {
    const { result } = await testTenantAiCredential(providerKey)
    testResults.value[providerKey] = result

    if (result.ok) {
      toast.success(t('aiSettings.keys.testOk', { latency: result.latency_ms }))
    } else {
      toast.warning(t('aiSettings.keys.testFailed'))
    }

    await loadCredentials()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    testingProvider.value = null
  }
}

/**
 * The last check outcome for a stored key, shaped for the row footer. Record
 * element access cannot be narrowed inside `v-if`, so null handling lives here.
 */
function credentialTestOutcome(
  credential: AiProviderCredential,
): { ok: boolean; message: string } | null {
  const result = testResults.value[credentialProviderKey(credential)]
  if (!result) return null

  return {
    ok: result.ok,
    message: result.ok
      ? t('aiAdmin.test.ok', { status: result.status, latency: result.latency_ms })
      : t('aiSettings.keys.testFailedReason', { reason: result.reason ?? 'unknown' }),
  }
}

const pendingRevoke = ref<AiProviderCredential | null>(null)
const revoking = ref(false)

async function confirmRevoke(): Promise<void> {
  if (!pendingRevoke.value || revoking.value) return

  revoking.value = true

  try {
    await revokeTenantAiCredential(pendingRevoke.value.id)
    pendingRevoke.value = null
    toast.success(t('aiSettings.keys.revoked'))
    await loadCredentials()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    revoking.value = false
  }
}

function credentialProviderName(credential: AiProviderCredential): string {
  const provider = credentials.value?.providers.find((candidate) => candidate.id === credential.provider_id)

  return provider?.name ?? `#${credential.provider_id}`
}

/** The test endpoint names a provider by key; the credential row only carries its id. */
function credentialProviderKey(credential: AiProviderCredential): string {
  const provider = credentials.value?.providers.find((candidate) => candidate.id === credential.provider_id)

  return provider?.key ?? ''
}

/* ------------------------------------------------------------------- usage */

const days = ref('30')

const dayOptions = computed(() => [
  { value: '7', label: t('common.last7Days') },
  { value: '30', label: t('common.last30Days') },
  { value: '90', label: t('aiAdmin.range90Days') },
])

async function loadUsage(): Promise<void> {
  usageLoading.value = true
  usageError.value = null

  try {
    usage.value = await fetchTenantAiUsage(Number(days.value))
  } catch (caught) {
    usageError.value = errorMessage(caught)
  } finally {
    usageLoading.value = false
  }
}

function selectDays(value: string): void {
  days.value = value
  void loadUsage()
}

/* ------------------------------------------------------------------ wiring */

function selectTab(key: string): void {
  tab.value = key

  if (key === 'keys' && credentials.value === null && !keysLoading.value) void loadCredentials()
  if (key === 'usage' && usage.value === null && !usageLoading.value) void loadUsage()
}

function reload(): void {
  if (tab.value === 'features') void loadSettings()
  if (tab.value === 'keys') void loadCredentials()
  if (tab.value === 'usage') void loadUsage()
}

onMounted(loadSettings)
</script>

<template>
  <div>
    <PageHeader :title="t('aiSettings.title')" :description="t('aiSettings.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="settingsLoading || keysLoading || usageLoading" @click="reload">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseTabs :tabs="tabs" :model-value="tab" @update:model-value="selectTab" />

    <!-- Features -->
    <section v-if="tab === 'features'" class="mt-4 space-y-4">
      <BaseAlert v-if="settingsError" tone="danger" dismissible @dismiss="settingsError = null">
        {{ settingsError }}
      </BaseAlert>

      <div v-if="settingsLoading" class="space-y-3">
        <BaseSkeleton block height="h-16" />
        <BaseSkeleton block height="h-16" />
        <BaseSkeleton block height="h-16" />
      </div>

      <template v-else-if="settings">
        <BaseAlert v-if="statusAlert" :tone="statusAlert.tone" :title="statusAlert.title">
          {{ statusAlert.body }}
        </BaseAlert>

        <BaseAlert v-if="settings.byok.platform_enabled" tone="info">
          {{ t('aiSettings.byokAvailable') }}
        </BaseAlert>

        <div class="surface divide-y divide-line">
          <div
            v-for="feature in settings.features"
            :key="feature.feature"
            class="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div class="min-w-0">
              <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                <span class="font-mono" dir="ltr">{{ feature.feature }}</span>
                <BaseBadge v-if="!feature.platform_enabled" tone="neutral">
                  {{ t('aiSettings.platformDisabled') }}
                </BaseBadge>
              </p>
              <p class="mt-0.5 text-caption text-muted">
                {{
                  feature.platform_enabled
                    ? t('aiSettings.featureHint')
                    : t('aiSettings.featurePlatformOff')
                }}
              </p>
            </div>

            <BaseSwitch
              :model-value="feature.enabled"
              :disabled="!canToggleFeatures || !feature.platform_enabled || togglingFeature === feature.feature"
              :aria-label="t('aiSettings.featureToggle', { feature: feature.feature })"
              @update:model-value="(next: boolean) => toggleFeature(feature.feature, next)"
            />
          </div>
        </div>

        <div v-if="settings.byok.platform_enabled" class="surface flex flex-wrap items-center justify-between gap-3 p-4">
          <div class="min-w-0">
            <p class="text-sm font-semibold text-ink">{{ t('aiSettings.byokOptInLabel') }}</p>
            <p class="mt-0.5 max-w-xl text-caption text-muted">{{ t('aiSettings.byokOptInHint') }}</p>
          </div>

          <BaseSwitch
            :model-value="settings.byok.opted_in"
            :disabled="!canManage || togglingByok"
            :aria-label="t('aiSettings.byokOptInLabel')"
            @update:model-value="toggleByok"
          />
        </div>
      </template>
    </section>

    <!-- My keys -->
    <section v-else-if="tab === 'keys'" class="mt-4 space-y-4">
      <BaseAlert v-if="keysError" tone="danger" dismissible @dismiss="keysError = null">
        {{ keysError }}
      </BaseAlert>

      <div v-if="keysLoading" class="space-y-3">
        <BaseSkeleton block height="h-16" />
        <BaseSkeleton block height="h-16" />
      </div>

      <template v-else-if="credentials">
        <BaseAlert v-if="!credentials.byok.platform_enabled" tone="info">
          {{ t('aiSettings.keys.notEnabled') }}
        </BaseAlert>

        <BaseAlert v-else-if="!credentials.byok.opted_in" tone="warning">
          {{ t('aiSettings.keys.notOptedIn') }}
        </BaseAlert>

        <BaseAlert tone="info">
          {{ t('aiSettings.keys.securityNote') }}
        </BaseAlert>

        <template v-if="credentials.byok.platform_enabled">
          <form class="surface space-y-4 p-5" @submit.prevent="saveCredential">
            <h2 class="text-h4 font-semibold text-ink">{{ t('aiSettings.keys.formTitle') }}</h2>
            <p class="text-caption text-muted">{{ t('aiSettings.keys.formHint') }}</p>

            <BaseAlert v-if="keyError" tone="danger">{{ keyError }}</BaseAlert>

            <div class="grid gap-4 sm:grid-cols-2">
              <BaseSelect
                v-model="keyForm.provider"
                :options="providerOptions"
                :label="t('aiSettings.keys.providerLabel')"
                :disabled="!canManage || providerOptions.length === 0"
                :error="keyFields.provider?.[0] ?? null"
              />
              <BaseInput
                v-model="keyForm.api_key"
                type="password"
                autocomplete="new-password"
                :label="t('aiSettings.keys.apiKeyLabel')"
                :hint="t('aiSettings.keys.apiKeyHint')"
                :error="keyFields.api_key?.[0] ?? null"
                :disabled="!canManage"
                required
              />
              <BaseInput
                v-model="keyForm.base_url"
                type="url"
                :label="t('aiSettings.keys.baseUrlLabel')"
                :hint="t('aiSettings.keys.baseUrlHint')"
                :error="keyFields.base_url?.[0] ?? null"
                :disabled="!canManage"
              />
              <BaseInput
                v-model="keyForm.model"
                :label="t('aiSettings.keys.modelLabel')"
                :hint="t('common.optional')"
                :error="keyFields.model?.[0] ?? null"
                :disabled="!canManage"
              />
            </div>

            <div class="flex justify-end">
              <BaseButton type="submit" :icon="KeyRound" :loading="savingKey" :disabled="!canManage">
                {{ t('aiSettings.keys.save') }}
              </BaseButton>
            </div>
          </form>

          <BaseEmptyState
            v-if="credentials.credentials.length === 0"
            :icon="KeyRound"
            :title="t('aiSettings.keys.emptyTitle')"
            :description="t('aiSettings.keys.emptyBody')"
            class="surface"
            compact
          />

          <ul v-else class="divide-y divide-line rounded-lg border border-line">
            <li v-for="credential in credentials.credentials" :key="credential.id" class="space-y-3 p-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-ink">
                    {{ credentialProviderName(credential) }}
                    <span class="ms-2 font-mono text-caption text-muted" dir="ltr">{{ credential.masked_key }}</span>
                  </p>
                  <p class="mt-0.5 text-caption text-muted">
                    <template v-if="credential.model">
                      <span class="font-mono" dir="ltr">{{ credential.model }}</span> ·
                    </template>
                    {{ t('aiAdmin.credential.lastChecked') }}:
                    <template v-if="credential.last_checked_at">
                      {{ formatDateTime(credential.last_checked_at) }}
                      <template v-if="credential.last_check_status"> · {{ credential.last_check_status }}</template>
                    </template>
                    <template v-else>{{ t('aiAdmin.credential.neverChecked') }}</template>
                  </p>
                  <p v-if="credential.base_url" class="mt-0.5 font-mono text-caption text-muted" dir="ltr">
                    {{ credential.base_url }}
                  </p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <BaseButton
                    variant="secondary"
                    size="sm"
                    :icon="ShieldCheck"
                    :loading="testingProvider === credentialProviderKey(credential)"
                    :disabled="!canManage || credentialProviderKey(credential) === ''"
                    @click="runTest(credentialProviderKey(credential))"
                  >
                    {{ t('aiSettings.keys.test') }}
                  </BaseButton>
                  <BaseButton
                    variant="ghost"
                    size="sm"
                    :icon="Trash2"
                    :aria-label="t('aiSettings.keys.revoke')"
                    :disabled="!canManage"
                    @click="pendingRevoke = credential"
                  />
                </div>
              </div>

              <div v-if="credentialTestOutcome(credential)" class="text-caption">
                <p :class="credentialTestOutcome(credential)?.ok ? 'text-success-ink' : 'text-danger-ink'">
                  {{ credentialTestOutcome(credential)?.message }}
                </p>
              </div>
            </li>
          </ul>
        </template>
      </template>
    </section>

    <!-- Usage -->
    <section v-else class="mt-4 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-h4 font-semibold text-ink">{{ t('aiSettings.usage.title') }}</h2>
        <BaseSelect
          :model-value="days"
          :options="dayOptions"
          :aria-label="t('aiAdmin.rangeLabel')"
          class="w-40"
          @update:model-value="selectDays"
        />
      </div>

      <BaseAlert v-if="usageError" tone="danger" dismissible @dismiss="usageError = null">
        {{ usageError }}
      </BaseAlert>

      <div v-if="usageLoading" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <BaseSkeleton v-for="index in 4" :key="index" block height="h-24" />
      </div>

      <template v-else-if="usage">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard :label="t('aiSettings.usage.todayRequests')" :value="formatNumber(usage.today_requests)" :icon="Activity" />
          <StatCard :label="t('aiSettings.usage.todayTokens')" :value="formatNumber(usage.today_tokens)" :icon="Activity" />
          <StatCard :label="t('aiSettings.usage.failures')" :value="formatNumber(usage.failures)" :icon="ShieldCheck" />
          <StatCard
            :label="t('aiSettings.usage.estimatedCost')"
            :value="formatCurrency(usage.estimated_cost_usd, 'USD')"
            :icon="CircleDollarSign"
            :hint="t('aiAdmin.usage.estimatesNote')"
          />
        </div>

        <BaseEmptyState
          v-if="usage.requests === 0"
          :icon="Sparkles"
          :title="t('aiSettings.usage.emptyTitle')"
          :description="t('aiSettings.usage.emptyBody')"
          class="surface"
          compact
        />

        <template v-else>
          <section>
            <h3 class="text-h4 font-semibold text-ink">{{ t('aiSettings.usage.byFeatureHeading') }}</h3>

            <BaseEmptyState
              v-if="usage.by_feature.length === 0"
              :icon="Activity"
              :title="t('aiSettings.usage.emptyTitle')"
              :description="t('aiSettings.usage.emptyBody')"
              class="surface mt-4"
              compact
            />

            <ul v-else class="mt-4 divide-y divide-line rounded-lg border border-line">
              <li v-for="row in usage.by_feature" :key="row.feature" class="flex flex-wrap items-center gap-4 p-4">
                <p class="min-w-40 flex-1 font-mono text-sm font-semibold text-ink" dir="ltr">{{ row.feature }}</p>
                <p class="text-caption text-muted">
                  {{ t('aiAdmin.usage.requestsLabel', { count: formatNumber(row.requests) }) }}
                  · {{ t('aiAdmin.usage.failuresLabel', { count: formatNumber(row.failures) }) }}
                  · {{ t('aiAdmin.usage.tokensLabel', { count: formatNumber(row.tokens) }) }}
                </p>
              </li>
            </ul>
          </section>

          <section>
            <h3 class="text-h4 font-semibold text-ink">{{ t('aiAdmin.usage.dailyHeading') }}</h3>

            <ul v-if="usage.daily.length > 0" class="mt-4 divide-y divide-line rounded-lg border border-line">
              <li v-for="row in usage.daily" :key="row.date" class="flex flex-wrap items-center gap-4 p-4">
                <p class="min-w-40 flex-1 text-sm font-semibold text-ink">{{ formatDateTime(row.date) }}</p>
                <p class="text-caption text-muted">
                  {{ t('aiAdmin.usage.requestsLabel', { count: formatNumber(row.requests) }) }}
                  · {{ t('aiAdmin.usage.failuresLabel', { count: formatNumber(row.failures) }) }}
                </p>
              </li>
            </ul>
          </section>
        </template>
      </template>
    </section>

    <!-- Revoke confirm -->
    <BaseModal
      :open="pendingRevoke !== null"
      :title="t('aiSettings.keys.revokeTitle')"
      :description="t('aiSettings.keys.revokeDescription')"
      size="sm"
      @close="pendingRevoke = null"
    >
      <p class="text-sm text-muted">
        {{ t('aiSettings.keys.revokeBody', { masked: pendingRevoke?.masked_key ?? '' }) }}
      </p>

      <template #footer>
        <BaseButton variant="ghost" @click="pendingRevoke = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="revoking" @click="confirmRevoke">
          {{ t('aiSettings.keys.revokeConfirm') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
