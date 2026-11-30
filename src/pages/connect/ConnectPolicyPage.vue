<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft, RefreshCw, Save, ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { usePermissions } from '@/composables/usePermissions'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  fetchMerchantConnectPolicy,
  updateMerchantConnectPolicy,
} from '@/services/connectService'
import { fetchStores } from '@/services/storeService'
import { localized } from '@/utils/connect'
import type { MerchantConnectPolicyStatus } from '@/types/connect'
import type { Store } from '@/types/catalogue'

/**
 * Merchant Connect policy editor.
 *
 * This page is configuration only. Every restriction is validated and enforced
 * by the server, and every decision in the table is returned by the same policy
 * service the write gateway uses. The browser never decides whether a provider
 * is allowed.
 */
const { t, locale } = useI18n()
const { can } = usePermissions()

const stores = ref<Store[]>([])
const storeId = ref('')
const scope = ref<'store' | 'tenant'>('store')
const status = ref<MerchantConnectPolicyStatus | null>(null)
const connectEnabled = ref(true)
const blockedProviders = ref('')
const blockedOperations = ref<string[]>([])

const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)

const arabic = computed(() => locale.value === 'ar')
const canManage = computed(() => can('integrations.manage'))
const platform = computed(() => status.value?.platform_policy ?? null)
const providers = computed(() => status.value?.providers ?? [])
const enforceableOperations = computed(() => status.value?.enforceable_operations ?? [])

const scopeValue = computed({
  get: (): string => scope.value,
  set: (value: string): void => {
    scope.value = value === 'tenant' ? 'tenant' : 'store'
  },
})

const storeOptions = computed(() => stores.value.map((store) => ({
  value: String(store.id),
  label: arabic.value ? (store.name_ar || store.name) : store.name,
})))

const scopeOptions = computed(() => [
  { value: 'store', label: t('connect.policy.scope.store') },
  { value: 'tenant', label: t('connect.policy.scope.tenant') },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function applyStatus(next: MerchantConnectPolicyStatus): void {
  status.value = next
  connectEnabled.value = next.settings.connect_enabled
  blockedProviders.value = next.settings.blocked_providers.join(', ')
  blockedOperations.value = [...next.settings.blocked_operations]
}

async function load(): Promise<void> {
  if (storeId.value === '') {
    status.value = null
    loading.value = false
    return
  }

  loading.value = true
  error.value = null

  try {
    applyStatus(await fetchMerchantConnectPolicy(Number(storeId.value), scope.value))
  } catch (caught) {
    status.value = null
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function sourceLabel(source: string): string {
  if (source === 'store') return t('connect.policy.source.store')
  if (source === 'tenant') return t('connect.policy.source.tenant')
  return t('connect.policy.source.default')
}

function decisionLabel(allowed: boolean): string {
  return allowed ? t('connect.policy.allow') : t('connect.policy.block')
}

function decisionReason(decision: MerchantConnectPolicyStatus['providers'][number]['decision']): string {
  if (decision.allowed) return ''
  return localized(decision.reason_en, decision.reason_ar, arabic.value)
}

function splitKeys(value: string): string[] {
  return [...new Set(value.split(',').map((item) => item.trim()).filter((item) => item !== ''))]
}

function toggleOperation(operation: string, checked: boolean): void {
  const next = new Set(blockedOperations.value)
  if (checked) {
    next.add(operation)
  } else {
    next.delete(operation)
  }
  blockedOperations.value = [...next]
}

async function save(): Promise<void> {
  if (!canManage.value || !status.value || saving.value) return

  saving.value = true
  error.value = null
  notice.value = null

  try {
    applyStatus(await updateMerchantConnectPolicy(Number(storeId.value), {
      connect_enabled: connectEnabled.value,
      blocked_providers: splitKeys(blockedProviders.value),
      blocked_operations: blockedOperations.value,
    }, scope.value))
    notice.value = t('connect.policy.saved')
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

watch([storeId, scope], () => {
  notice.value = null
  void load()
})

onMounted(async () => {
  try {
    stores.value = await fetchStores({ activeOnly: true })
  } catch (caught) {
    error.value = errorMessage(caught)
  }

  if (stores.value.length > 0) {
    storeId.value = String(stores.value[0]?.id ?? '')
  }

  await load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('connect.policy.title')" :description="t('connect.policy.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="ArrowLeft" :to="{ name: 'connect.index' }">
          {{ t('connect.policy.back') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" class="mt-4" dismissible @dismiss="error = null">
      {{ error }}
    </BaseAlert>
    <BaseAlert v-if="notice" tone="success" class="mt-4" dismissible @dismiss="notice = null">
      {{ notice }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-4">
      <BaseSkeleton block height="h-24" />
      <BaseSkeleton block height="h-64" />
    </div>

    <BaseEmptyState
      v-else-if="stores.length === 0"
      class="mt-4"
      :title="t('connect.policy.noStores')"
      :description="t('connect.policy.selectStore')"
    />

    <template v-else-if="status">
      <div class="mt-4 grid gap-4 lg:grid-cols-2">
        <BaseSelect
          v-model="storeId"
          :label="t('connect.policy.store')"
          :options="storeOptions"
          :placeholder="t('connect.policy.selectStore')"
        />
        <BaseSelect
          v-model="scopeValue"
          :label="t('connect.policy.scope')"
          :options="scopeOptions"
        />
      </div>

      <section class="mt-4 rounded-xl border border-line bg-surface p-5">
        <div class="flex items-start gap-3">
          <ShieldCheck class="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-base font-semibold text-ink">{{ t('connect.policy.platformTitle') }}</h2>
              <BaseBadge size="sm" tone="info">{{ t('connect.policy.platformBody') }}</BaseBadge>
            </div>
            <dl v-if="platform" class="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt class="text-muted">{{ t('connect.policy.platformMode') }}</dt>
                <dd class="font-mono text-ink">{{ platform.mode }}</dd>
              </div>
              <div>
                <dt class="text-muted">{{ t('connect.policy.enabled') }}</dt>
                <dd class="text-ink">{{ platform.enabled ? t('connect.policy.enabled') : '—' }}</dd>
              </div>
              <div>
                <dt class="text-muted">{{ t('connect.policy.platformProviders') }}</dt>
                <dd class="font-mono text-ink">{{ platform.allowed_providers.join(', ') || '—' }}</dd>
              </div>
              <div>
                <dt class="text-muted">{{ t('connect.policy.platformBlocked') }}</dt>
                <dd class="font-mono text-ink">{{ platform.blocked_operations.join(', ') || '—' }}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section class="mt-4 rounded-xl border border-line bg-surface p-5">
        <h2 class="text-base font-semibold text-ink">{{ t('connect.policy.settingsTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('connect.policy.settingsBody') }}</p>

        <div class="mt-4 space-y-5">
          <BaseSwitch
            v-model="connectEnabled"
            :label="t('connect.policy.connectEnabled')"
            :disabled="!canManage || saving"
          />

          <BaseTextarea
            v-model="blockedProviders"
            :label="t('connect.policy.blockedProviders')"
            :hint="t('connect.policy.blockedProvidersHint')"
            :placeholder="t('connect.policy.blockedProvidersHint')"
            :disabled="!canManage || saving"
            :rows="2"
            :maxlength="2000"
          />

          <div>
            <p class="mb-2 text-sm font-medium text-ink">{{ t('connect.policy.blockedOperations') }}</p>
            <p class="mb-2 text-small text-muted">{{ t('connect.policy.blockedOperationsHint') }}</p>
            <div class="flex flex-wrap gap-4">
              <BaseCheckbox
                v-for="operation in enforceableOperations"
                :key="operation"
                :model-value="blockedOperations.includes(operation)"
                :label="operation"
                :disabled="!canManage || saving"
                @update:model-value="toggleOperation(operation, $event)"
              />
            </div>
          </div>

          <p v-if="!canManage" class="text-small text-muted">{{ t('connect.policy.manageOnly') }}</p>

          <div class="flex justify-end">
            <BaseButton
              variant="primary"
              :icon="Save"
              :loading="saving"
              :disabled="!canManage"
              @click="save"
            >
              {{ saving ? t('connect.policy.saving') : t('connect.policy.save') }}
            </BaseButton>
          </div>
        </div>
      </section>

      <section class="mt-4 rounded-xl border border-line bg-surface p-5">
        <h2 class="text-base font-semibold text-ink">{{ t('connect.policy.effectiveTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('connect.policy.effectiveBody') }}</p>

        <dl class="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-muted">{{ t('connect.policy.source') }}</dt>
            <dd class="text-ink">{{ sourceLabel(status.source) }}</dd>
          </div>
          <div>
            <dt class="text-muted">{{ t('connect.policy.effectiveEnabled') }}</dt>
            <dd class="text-ink">{{ status.effective_settings.connect_enabled ? t('connect.policy.enabled') : t('connect.policy.block') }}</dd>
          </div>
          <div>
            <dt class="text-muted">{{ t('connect.policy.blockedProviders') }}</dt>
            <dd class="font-mono text-ink">{{ status.effective_settings.blocked_providers.join(', ') || '—' }}</dd>
          </div>
          <div>
            <dt class="text-muted">{{ t('connect.policy.blockedOperations') }}</dt>
            <dd class="font-mono text-ink">{{ status.effective_settings.blocked_operations.join(', ') || '—' }}</dd>
          </div>
          <div>
            <dt class="text-muted">{{ t('connect.policy.updatedAt') }}</dt>
            <dd class="text-ink">{{ status.updated_at ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-muted">{{ t('connect.policy.updatedBy') }}</dt>
            <dd class="text-ink">{{ status.updated_by ?? '—' }}</dd>
          </div>
        </dl>
      </section>

      <section class="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
        <div class="border-b border-line px-5 py-4">
          <h2 class="text-base font-semibold text-ink">{{ t('connect.policy.providersTitle') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('connect.policy.providersBody') }}</p>
        </div>

        <div class="divide-y divide-line">
          <div
            v-for="provider in providers"
            :key="provider.key"
            class="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
          >
            <div class="min-w-0">
              <p class="font-medium text-ink">
                {{ localized(provider.name, provider.name_ar, arabic) }}
              </p>
              <p class="font-mono text-caption text-muted">{{ provider.key }}</p>
              <p v-if="decisionReason(provider.decision)" class="mt-1 text-small text-danger-ink">
                {{ decisionReason(provider.decision) }}
              </p>
            </div>
            <BaseBadge
              :tone="provider.decision.allowed ? 'success' : 'danger'"
              size="sm"
            >
              {{ decisionLabel(provider.decision.allowed) }}
            </BaseBadge>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
