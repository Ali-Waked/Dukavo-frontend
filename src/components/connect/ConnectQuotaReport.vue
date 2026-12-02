<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw } from '@/components/icons'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import {
  fetchPlatformConnectQuotas,
  fetchTenantConnectQuotas,
} from '@/services/connectService'
import { formatNumber } from '@/utils/format'
import type {
  ConnectQuotaCap,
  ConnectQuotaQuery,
  ConnectQuotaSnapshot,
  PlatformConnectQuotaQuery,
} from '@/types/connect'

/**
 * Read-only Connect quota position.
 *
 * The server resolves the tenant, the effective plan caps, the platform
 * ceilings and every usage figure. This component only narrows the requested
 * scope: the merchant endpoint never sends a tenant id or a user id, and the
 * platform endpoint sends only an explicitly chosen workspace and store.
 */
const props = defineProps<{ mode: 'tenant' | 'platform' }>()

const { t, tDynamic } = useI18n()

const loading = ref(false)
const error = ref<string | null>(null)
const validationError = ref<string | null>(null)
const quota = ref<ConnectQuotaSnapshot | null>(null)
const tenantId = ref('')
const storeId = ref('')

const isPlatform = computed(() => props.mode === 'platform')
const caps = computed<Array<[string, ConnectQuotaCap]>>(() =>
  Object.entries(quota.value?.caps ?? {}),
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function optionalId(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') {
    return null
  }

  const parsed = Number(trimmed)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

function validate(): boolean {
  validationError.value = null

  if (storeId.value.trim() !== '' && optionalId(storeId.value) === null) {
    validationError.value = t('connect.quota.invalidId')
    return false
  }

  if (isPlatform.value && optionalId(tenantId.value) === null) {
    validationError.value = t('connect.quota.invalidId')
    return false
  }

  return true
}

function tenantQuery(): ConnectQuotaQuery {
  const store = optionalId(storeId.value)
  return store === null ? {} : { store_id: store }
}

function platformQuery(): PlatformConnectQuotaQuery {
  const query: PlatformConnectQuotaQuery = {
    tenant_id: optionalId(tenantId.value) as number,
  }
  const store = optionalId(storeId.value)

  if (store !== null) {
    query.store_id = store
  }

  return query
}

async function load(): Promise<void> {
  if (!validate()) {
    return
  }

  loading.value = true
  error.value = null

  try {
    quota.value = isPlatform.value
      ? await fetchPlatformConnectQuotas(platformQuery())
      : await fetchTenantConnectQuotas(tenantQuery())
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function resetScope(): void {
  tenantId.value = ''
  storeId.value = ''
  quota.value = null
  validationError.value = null

  if (!isPlatform.value) {
    void load()
  }
}

function figure(value: number, metric: string): string {
  return formatNumber(value, metric === 'cost_usd' ? 4 : 0)
}

function limitLabel(cap: ConnectQuotaCap): string {
  return cap.limit > 0 ? figure(cap.limit, cap.metric) : t('connect.quota.unlimited')
}

function remainingLabel(cap: ConnectQuotaCap): string {
  if (!cap.applicable) {
    return t('connect.quota.notApplicable')
  }

  return cap.remaining === null ? t('connect.quota.unlimited') : figure(cap.remaining, cap.metric)
}

function percentLabel(cap: ConnectQuotaCap): string {
  if (!cap.applicable || cap.percent === null) {
    return t('connect.quota.notApplicable')
  }

  return `${formatNumber(cap.percent, 2)}%`
}

function capLabel(name: string): string {
  return tDynamic('connect.quota.cap', name)
}

function sourceTone(source: string): 'info' | 'neutral' {
  return source === 'plan' ? 'info' : 'neutral'
}

onMounted(() => {
  if (!isPlatform.value) {
    void load()
  }
})
</script>

<template>
  <div class="space-y-4">
    <section class="panel space-y-4 p-4" :aria-label="t('connect.quota.filters')">
      <div class="grid gap-4 md:grid-cols-2">
        <BaseInput
          v-if="isPlatform"
          v-model="tenantId"
          type="number"
          :label="t('connect.quota.workspaceId')"
          placeholder=" "
        />
        <BaseInput
          v-model="storeId"
          type="number"
          :label="t('connect.quota.storeId')"
          placeholder=" "
        />
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <BaseButton variant="ghost" @click="resetScope">
          {{ t('connect.usage.reset') }}
        </BaseButton>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.quota.refresh') }}
        </BaseButton>
      </div>
    </section>

    <BaseAlert v-if="error" tone="danger">
      {{ error }}
    </BaseAlert>

    <BaseAlert v-if="validationError" tone="warning">
      {{ validationError }}
    </BaseAlert>

    <div v-if="loading && quota === null" class="panel p-4">
      <BaseSkeleton :rows="4" />
    </div>

    <BaseEmptyState
      v-else-if="quota === null"
      :title="t('connect.quota.emptyTitle')"
      :description="t('connect.quota.emptyBody')"
    />

    <template v-else>
      <section class="panel space-y-4 p-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-h4 font-semibold text-ink">{{ t('connect.quota.limitsTitle') }}</h2>
          <BaseBadge :tone="quota.enforcement_enabled ? 'success' : 'neutral'" dot size="sm">
            {{ quota.enforcement_enabled ? t('connect.quota.enforced') : t('connect.quota.notEnforced') }}
          </BaseBadge>
        </div>
        <p class="text-small text-muted">{{ t('connect.quota.limitsBody') }}</p>
        <dl class="grid gap-4 text-small sm:grid-cols-3">
          <div>
            <dt class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.quota.warningLabel') }}</dt>
            <dd class="mt-1 font-medium text-ink">
              {{ t('connect.quota.warningRatio', { percent: Math.round(quota.warning_ratio * 100) }) }}
            </dd>
          </div>
          <div>
            <dt class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.quota.reservationLabel') }}</dt>
            <dd class="mt-1 font-medium text-ink">
              {{ t('connect.quota.reservationTtl', { seconds: quota.reservation_ttl_seconds }) }}
            </dd>
          </div>
          <div>
            <dt class="text-caption uppercase tracking-wide text-subtle">{{ t('connect.quota.scope') }}</dt>
            <dd class="mt-1 font-medium text-ink">
              {{ quota.store_id === null ? t('connect.quota.allScopes') : t('connect.quota.storeNumber', { id: quota.store_id }) }}
            </dd>
          </div>
        </dl>
      </section>

      <BaseAlert tone="info">
        {{ t('connect.quota.estimateNotice') }}
      </BaseAlert>

      <section class="panel overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-small">
            <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
              <tr>
                <th scope="col" class="px-4 py-2 text-start">{{ t('connect.quota.cap') }}</th>
                <th scope="col" class="px-4 py-2 text-start">{{ t('connect.quota.window') }}</th>
                <th scope="col" class="px-4 py-2 text-start">{{ t('connect.quota.scope') }}</th>
                <th scope="col" class="px-4 py-2 text-end">{{ t('connect.quota.limit') }}</th>
                <th scope="col" class="px-4 py-2 text-end">{{ t('connect.quota.used') }}</th>
                <th scope="col" class="px-4 py-2 text-end">{{ t('connect.quota.remaining') }}</th>
                <th scope="col" class="px-4 py-2 text-end">{{ t('connect.quota.percent') }}</th>
                <th scope="col" class="px-4 py-2 text-start">{{ t('connect.quota.source') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="[name, cap] in caps"
                :key="name"
                class="border-b border-line last:border-0"
              >
                <td class="px-4 py-2 font-medium text-ink">
                  <span class="inline-flex items-center gap-2">
                    {{ capLabel(name) }}
                    <BaseBadge v-if="cap.warning" tone="warning" size="sm">
                      {{ t('connect.quota.warning') }}
                    </BaseBadge>
                  </span>
                </td>
                <td class="px-4 py-2 text-muted">{{ tDynamic('connect.quota.window', cap.window) }}</td>
                <td class="px-4 py-2 text-muted">{{ tDynamic('connect.quota.scope', cap.scope) }}</td>
                <td class="px-4 py-2 text-end text-ink">{{ limitLabel(cap) }}</td>
                <td class="px-4 py-2 text-end text-muted">
                  {{ cap.applicable ? figure(cap.used, cap.metric) : t('connect.quota.notApplicable') }}
                </td>
                <td class="px-4 py-2 text-end text-muted">{{ remainingLabel(cap) }}</td>
                <td class="px-4 py-2 text-end text-muted">{{ percentLabel(cap) }}</td>
                <td class="px-4 py-2 text-muted">
                  <BaseBadge :tone="sourceTone(cap.source)" size="sm">
                    {{ tDynamic('connect.quota.source', cap.source) }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>
