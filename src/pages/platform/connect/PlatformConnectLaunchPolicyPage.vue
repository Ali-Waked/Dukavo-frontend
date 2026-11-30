<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AlertTriangle, ArrowLeft, Eye, RefreshCw, Save, ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { usePermissions } from '@/composables/usePermissions'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  fetchPlatformConnect,
  previewPlatformConnectLaunchPolicy,
  updatePlatformConnectLaunchPolicy,
} from '@/services/connectService'
import { localized } from '@/utils/connect'
import { formatDateTime } from '@/utils/format'
import type {
  ConnectLaunchPolicyDecision,
  ConnectLaunchPolicyPreview,
  ConnectLaunchPolicySnapshot,
  PlatformConnectOverview,
  PlatformConnectProvider,
} from '@/types/connect'

/**
 * Platform Owner launch-policy centre.
 *
 * Every decision shown here comes from ConnectLaunchPolicy on the server. The
 * page edits configuration through the same audited service the backend uses;
 * it never computes launch eligibility locally and never renders a client-side
 * permission as authority.
 */
const { t, locale } = useI18n()
const { can } = usePermissions()

const loading = ref(true)
const saving = ref(false)
const previewing = ref(false)
const loadError = ref<string | null>(null)
const notice = ref<string | null>(null)
const overview = ref<PlatformConnectOverview | null>(null)

const enabled = ref(true)
const allowedProviders = ref('')
const blockedOperations = ref('')
const errors = ref<{ allowedProviders: string | null; blockedOperations: string | null }>({
  allowedProviders: null,
  blockedOperations: null,
})

const previewOpen = ref(false)
const confirmOpen = ref(false)
const preview = ref<ConnectLaunchPolicyPreview | null>(null)

const arabic = computed(() => locale.value === 'ar')
const canManage = computed(() => can('integrations_admin.manage'))

const snapshot = computed<ConnectLaunchPolicySnapshot | null>(() => overview.value?.launch_policy ?? null)
const providers = computed<PlatformConnectProvider[]>(() => overview.value?.providers ?? [])
const history = computed(() => overview.value?.launch_policy_history ?? [])

const supportedOperations = computed<string[]>(() => [
  ...new Set(providers.value.flatMap((provider) => provider.supported_operations ?? [])),
])

const parsedAllowed = computed(() => splitKeys(allowedProviders.value))
const parsedBlocked = computed(() => splitKeys(blockedOperations.value))

const dirty = computed(() => {
  const current = snapshot.value
  if (current === null) return false
  return (
    enabled.value !== current.enabled ||
    parsedAllowed.value.join(',') !== current.allowed_providers.join(',') ||
    parsedBlocked.value.join(',') !== current.blocked_operations.join(',')
  )
})

const addedProviders = computed(() => {
  const current = snapshot.value?.allowed_providers ?? []
  return parsedAllowed.value.filter((key) => !current.includes(key))
})

const approvalWarning = computed(() =>
  addedProviders.value.some((key) => {
    const provider = providers.value.find((item) => item.key === key)
    return (
      provider?.implementation_status === 'awaiting_provider_access' ||
      provider?.availability === 'awaiting_provider_access'
    )
  }),
)

const riskyChange = computed(() => {
  const current = snapshot.value
  if (current === null) return false
  return (
    enabled.value !== current.enabled ||
    addedProviders.value.length > 0 ||
    parsedBlocked.value.join(',') !== current.blocked_operations.join(',')
  )
})

function splitKeys(value: string): string[] {
  return [...new Set(value.split(',').map((item) => item.trim()).filter((item) => item !== ''))]
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function setFormFromSnapshot(value: ConnectLaunchPolicySnapshot): void {
  enabled.value = value.enabled
  allowedProviders.value = value.allowed_providers.join(', ')
  blockedOperations.value = value.blocked_operations.join(', ')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    overview.value = await fetchPlatformConnect()
    if (overview.value !== null) {
      setFormFromSnapshot(overview.value.launch_policy)
    }
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function validate(): boolean {
  const next = {
    allowedProviders: null as string | null,
    blockedOperations: null as string | null,
  }

  if (enabled.value && parsedAllowed.value.length === 0) {
    next.allowedProviders = t('connect.launchPolicy.allowedRequired')
  }

  const unknown = parsedBlocked.value.find((operation) => !supportedOperations.value.includes(operation))
  if (unknown !== undefined) {
    next.blockedOperations = t('connect.launchPolicy.unknownOperation', { operation: unknown })
  }

  errors.value = next
  return next.allowedProviders === null && next.blockedOperations === null
}

function payload(): { enabled: boolean; allowed_providers: string; blocked_operations: string } {
  return {
    enabled: enabled.value,
    allowed_providers: allowedProviders.value,
    blocked_operations: blockedOperations.value,
  }
}

async function openPreview(): Promise<void> {
  notice.value = null
  if (!validate()) return

  previewing.value = true
  try {
    preview.value = await previewPlatformConnectLaunchPolicy(payload())
    previewOpen.value = true
  } catch (caught) {
    notice.value = errorMessage(caught)
  } finally {
    previewing.value = false
  }
}

function requestSave(): void {
  notice.value = null
  if (!canManage.value || !validate()) return
  confirmOpen.value = true
}

async function save(): Promise<void> {
  if (!canManage.value || !validate()) return

  saving.value = true
  notice.value = null

  try {
    const result = await updatePlatformConnectLaunchPolicy(payload())
    confirmOpen.value = false
    previewOpen.value = false
    await load()
    setFormFromSnapshot(result.launch_policy)
    notice.value = t('connect.launchPolicy.saved')
  } catch (caught) {
    notice.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

function decisionLabel(decision: ConnectLaunchPolicyDecision | undefined): string {
  return decision?.allowed === false ? t('connect.launchPolicy.block') : t('connect.launchPolicy.allow')
}

function decisionReason(decision: ConnectLaunchPolicyDecision | undefined): string | null {
  if (decision === undefined || decision.allowed) return null
  return localized(decision.reason_en, decision.reason_ar, arabic.value)
}

function providerLabel(provider: PlatformConnectProvider): string {
  return localized(provider.name, provider.name_ar, arabic.value)
}

function approvalLabel(provider: PlatformConnectProvider): string {
  const awaiting =
    provider.implementation_status === 'awaiting_provider_access' ||
    provider.availability === 'awaiting_provider_access'
  return awaiting ? t('connect.launchPolicy.approvalRequired') : t('connect.launchPolicy.approvalNone')
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('connect.launchPolicy.title')" :description="t('connect.launchPolicy.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="ArrowLeft" :to="{ name: 'platform.connect' }">
          {{ t('connect.launchPolicy.back') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>
    <BaseAlert v-if="notice" tone="info" class="mt-4" dismissible @dismiss="notice = null">
      {{ notice }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-32" />
      <BaseSkeleton block height="h-64" />
    </div>

    <template v-else-if="snapshot">
      <section class="mt-4 rounded-xl border border-line bg-surface p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.launchPolicy.globalTitle') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('connect.launchPolicy.globalBody') }}</p>
          </div>
          <BaseBadge :tone="snapshot.enabled ? 'warning' : 'success'" size="sm" dot>
            {{ snapshot.mode }}
          </BaseBadge>
        </div>

        <dl class="mt-4 grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <dt class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.launchPolicy.enabled') }}</dt>
            <dd class="mt-1 font-medium text-ink">{{ snapshot.enabled ? t('common.yes') : t('common.no') }}</dd>
          </div>
          <div>
            <dt class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.launchPolicy.source') }}</dt>
            <dd class="mt-1 font-medium text-ink">{{ snapshot.source_label }}</dd>
          </div>
          <div>
            <dt class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.launchPolicy.lastUpdated') }}</dt>
            <dd class="mt-1 font-medium text-ink">
              {{ snapshot.last_updated_at ? formatDateTime(snapshot.last_updated_at) : t('connect.launchPolicy.notUpdated') }}
            </dd>
          </div>
          <div>
            <dt class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.launchPolicy.updatedBy') }}</dt>
            <dd class="mt-1 font-medium text-ink">{{ snapshot.last_updated_by ?? '—' }}</dd>
          </div>
        </dl>

        <div class="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <p class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.launchPolicy.allowedProviders') }}</p>
            <p class="mt-1 font-mono text-small text-ink">{{ snapshot.allowed_providers.join(', ') || '—' }}</p>
          </div>
          <div>
            <p class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.launchPolicy.blockedOperations') }}</p>
            <p class="mt-1 font-mono text-small text-ink">{{ snapshot.blocked_operations.join(', ') || '—' }}</p>
          </div>
        </div>

        <div class="mt-4 grid gap-3 lg:grid-cols-2">
          <BaseAlert tone="info">
            <span class="font-medium">{{ t('connect.launchPolicy.messageEn') }}:</span>
            {{ snapshot.message_en }}
          </BaseAlert>
          <BaseAlert tone="info">
            <span class="font-medium">{{ t('connect.launchPolicy.messageAr') }}:</span>
            {{ snapshot.message_ar }}
          </BaseAlert>
        </div>
      </section>

      <section class="mt-6 rounded-xl border border-line bg-surface p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('connect.launchPolicy.editorTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('connect.launchPolicy.editorBody') }}</p>

        <BaseAlert v-if="!canManage" tone="warning" class="mt-4">
          {{ t('connect.launchPolicy.manageOnly') }}
        </BaseAlert>

        <div class="mt-4 max-w-2xl space-y-4">
          <BaseSwitch
            v-model="enabled"
            :label="t('connect.launchPolicy.enabled')"
            :disabled="!canManage || saving"
          />

          <BaseTextarea
            v-model="allowedProviders"
            :label="t('connect.launchPolicy.allowedProviders')"
            :hint="t('connect.launchPolicy.allowedHint')"
            :error="errors.allowedProviders"
            :placeholder="t('connect.launchPolicy.allowedHint')"
            :disabled="!canManage || saving"
            :rows="2"
            :maxlength="2000"
          />

          <BaseTextarea
            v-model="blockedOperations"
            :label="t('connect.launchPolicy.blockedOperations')"
            :hint="t('connect.launchPolicy.blockedHint')"
            :error="errors.blockedOperations"
            :placeholder="supportedOperations.join(', ')"
            :disabled="!canManage || saving"
            :rows="2"
            :maxlength="500"
          />

          <p class="text-small text-muted">{{ t('connect.launchPolicy.editorHint') }}</p>
          <p class="text-small text-subtle">{{ t('connect.launchPolicy.operations') }}: {{ supportedOperations.join(', ') }}</p>

          <BaseAlert v-if="riskyChange" tone="warning">{{ t('connect.launchPolicy.riskyChange') }}</BaseAlert>
          <BaseAlert tone="warning">{{ t('connect.launchPolicy.unknownPricingWarning') }}</BaseAlert>
          <BaseAlert v-if="approvalWarning" tone="warning">{{ t('connect.launchPolicy.approvalWarning') }}</BaseAlert>

          <div class="flex flex-wrap gap-2">
            <BaseButton
              variant="secondary"
              :icon="Eye"
              :loading="previewing"
              :disabled="!dirty || previewing"
              @click="openPreview"
            >
              {{ t('connect.launchPolicy.preview') }}
            </BaseButton>
            <BaseButton
              variant="primary"
              :icon="Save"
              :loading="saving"
              :disabled="!canManage || !dirty || saving"
              @click="requestSave"
            >
              {{ t('connect.launchPolicy.save') }}
            </BaseButton>
          </div>
        </div>
      </section>

      <section class="mt-6">
        <h2 class="text-h3 font-semibold text-ink">{{ t('connect.launchPolicy.providersTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('connect.launchPolicy.providersBody') }}</p>

        <BaseEmptyState
          v-if="providers.length === 0"
          :icon="ShieldCheck"
          :title="t('connect.platform.noProviders')"
          :description="t('connect.platform.noProvidersBody')"
        />

        <div v-else class="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
          <table class="w-full min-w-[72rem] text-sm">
            <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
              <tr>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.provider') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.implementation') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.credentials') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.approval') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.verification') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.decision') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.operations') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.pricing') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="provider in providers" :key="provider.key" class="align-top">
                <td class="px-4 py-3">
                  <p class="font-medium text-ink">{{ providerLabel(provider) }}</p>
                  <p class="mt-0.5 font-mono text-caption text-subtle">{{ provider.key }}</p>
                </td>
                <td class="px-4 py-3 text-muted">{{ provider.implementation_status }}</td>
                <td class="px-4 py-3">
                  <BaseBadge :tone="provider.platform_configured ? 'success' : 'warning'" size="sm">
                    {{ provider.platform_configured ? t('connect.platform.configured') : t('connect.platform.notConfigured') }}
                  </BaseBadge>
                </td>
                <td class="px-4 py-3 text-muted">{{ approvalLabel(provider) }}</td>
                <td class="px-4 py-3 text-muted">{{ t('connect.launchPolicy.notVerified') }}</td>
                <td class="px-4 py-3">
                  <BaseBadge :tone="provider.launch_policy?.allowed === false ? 'danger' : 'success'" size="sm">
                    {{ decisionLabel(provider.launch_policy) }}
                  </BaseBadge>
                  <p v-if="decisionReason(provider.launch_policy)" class="mt-1 max-w-xs text-caption text-danger-ink">
                    {{ decisionReason(provider.launch_policy) }}
                  </p>
                </td>
                <td class="px-4 py-3 font-mono text-caption text-muted">
                  {{ (provider.supported_operations ?? []).join(', ') }}
                </td>
                <td class="px-4 py-3">
                  <BaseBadge tone="warning" size="sm">{{ t('connect.launchPolicy.pricingUnknown') }}</BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="mt-8">
        <h2 class="text-h3 font-semibold text-ink">{{ t('connect.launchPolicy.historyTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('connect.launchPolicy.historyBody') }}</p>

        <BaseEmptyState
          v-if="history.length === 0"
          :icon="AlertTriangle"
          :title="t('connect.launchPolicy.noHistory')"
        />

        <div v-else class="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
          <table class="w-full min-w-[48rem] text-sm">
            <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
              <tr>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.at') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.key') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.launchPolicy.actor') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('common.status') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="row in history" :key="row.id" class="align-top">
                <td class="px-4 py-3 text-caption text-muted">
                  {{ row.created_at ? formatDateTime(row.created_at) : '—' }}
                </td>
                <td class="px-4 py-3 font-mono text-caption text-ink">{{ row.key ?? '—' }}</td>
                <td class="px-4 py-3 text-muted">{{ row.actor?.name ?? '—' }}</td>
                <td class="px-4 py-3 text-muted">{{ row.action_label }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <BaseModal
      :open="previewOpen"
      :title="t('connect.launchPolicy.previewTitle')"
      :description="t('connect.launchPolicy.previewBody')"
      size="xl"
      @close="previewOpen = false"
    >
      <template v-if="preview">
        <div class="grid gap-3 sm:grid-cols-2">
          <BaseAlert tone="info">{{ preview.launch_policy.message_en }}</BaseAlert>
          <BaseAlert tone="info">{{ preview.launch_policy.message_ar }}</BaseAlert>
        </div>
        <p class="mt-4 text-sm text-ink">
          {{ t('connect.launchPolicy.allowedProviders') }}:
          <span class="font-mono">{{ preview.launch_policy.allowed_providers.join(', ') || '—' }}</span>
        </p>
        <p class="mt-1 text-sm text-ink">
          {{ t('connect.launchPolicy.blockedOperations') }}:
          <span class="font-mono">{{ preview.launch_policy.blocked_operations.join(', ') || '—' }}</span>
        </p>

        <h3 class="mt-5 text-h5 font-semibold text-ink">{{ t('connect.launchPolicy.previewProviders') }}</h3>
        <ul class="mt-2 space-y-2">
          <li
            v-for="provider in preview.providers"
            :key="provider.key"
            class="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-medium text-ink">{{ providerLabel(provider) }}</span>
              <BaseBadge :tone="provider.launch_policy?.allowed === false ? 'danger' : 'success'" size="sm">
                {{ decisionLabel(provider.launch_policy) }}
              </BaseBadge>
            </div>
            <p v-if="decisionReason(provider.launch_policy)" class="mt-1 text-caption text-danger-ink">
              {{ decisionReason(provider.launch_policy) }}
            </p>
          </li>
        </ul>
      </template>

      <template #footer>
        <BaseButton variant="secondary" @click="previewOpen = false">{{ t('connect.launchPolicy.cancel') }}</BaseButton>
        <BaseButton
          v-if="canManage"
          variant="primary"
          :loading="saving"
          @click="save"
        >
          {{ t('connect.launchPolicy.save') }}
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :open="confirmOpen"
      :title="t('connect.launchPolicy.confirmTitle')"
      :description="t('connect.launchPolicy.confirmBody')"
      size="md"
      @close="confirmOpen = false"
    >
      <BaseAlert v-if="riskyChange" tone="warning">{{ t('connect.launchPolicy.riskyChange') }}</BaseAlert>
      <BaseAlert tone="warning">{{ t('connect.launchPolicy.unknownPricingWarning') }}</BaseAlert>
      <BaseAlert v-if="approvalWarning" tone="warning">{{ t('connect.launchPolicy.approvalWarning') }}</BaseAlert>

      <template #footer>
        <BaseButton variant="secondary" @click="confirmOpen = false">{{ t('connect.launchPolicy.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="saving" @click="save">
          {{ t('connect.launchPolicy.confirmAction') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
