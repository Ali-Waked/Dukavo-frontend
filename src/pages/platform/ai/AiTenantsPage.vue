<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  History,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Users,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { useDebounce } from '@/composables/useDebounce'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchPlatformAiTenants,
  fetchTenantAiAccess,
  grantTenantAiAccess,
  restrictTenantAiAccess,
  restoreTenantAiAccess,
  revokeTenantAiAccessControl,
  suspendTenantAiAccess,
  type PlatformTenantAiRow,
  type TenantAiAccessOverview,
  type TenantAiControl,
} from '@/services/aiAdminService'
import { formatDateTime, formatNumber } from '@/utils/format'

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_admin.manage'))

const rows = ref<PlatformTenantAiRow[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const search = ref('')
const debouncedSearch = useDebounce(search, 300)

const selectedId = ref<number | null>(null)
const detail = ref<TenantAiAccessOverview | null>(null)
const detailLoading = ref(false)
const detailError = ref<string | null>(null)

const actionModal = ref<null | 'grant' | 'restrict' | 'suspend' | 'restore'>(null)
const actionLoading = ref(false)
const actionForm = reactive({
  starts_at: '',
  expires_at: '',
  is_unlimited: false,
  reason: '',
  internal_notes: '',
})

const columns = computed<TableColumn[]>(() => [
  { key: 'tenant', label: t('nav.tenants') },
  { key: 'status', label: t('aiAdmin.tenants.status') },
  { key: 'reason', label: t('aiAdmin.tenants.reason') },
  { key: 'controls', label: t('aiAdmin.tenants.controls') },
  { key: 'actions', label: t('common.actions'), align: 'end' },
])

function err(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function reasonLabel(reason: string | null | undefined): string {
  if (!reason) return t('common.none')
  const key = `aiAdmin.tenants.reasonCode.${reason}`
  const translated = t(key as any)
  return translated === key ? reason : translated
}

function stateTone(available: boolean, reason?: string | null): 'success' | 'warning' | 'danger' | 'neutral' {
  if (available) return 'success'
  if (reason?.includes('suspend') || reason?.includes('restricted')) return 'danger'
  if (reason?.includes('subscription') || reason?.includes('not_entitled')) return 'warning'
  return 'neutral'
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const res = await fetchPlatformAiTenants({ per_page: 50, search: debouncedSearch.value || undefined })
    rows.value = res.data
  } catch (caught) {
    error.value = err(caught)
  } finally {
    loading.value = false
  }
}

async function loadDetail(): Promise<void> {
  if (selectedId.value == null) {
    detail.value = null
    return
  }
  detailLoading.value = true
  detailError.value = null
  try {
    detail.value = await fetchTenantAiAccess(selectedId.value)
  } catch (caught) {
    detailError.value = err(caught)
  } finally {
    detailLoading.value = false
  }
}

function openAction(kind: 'grant' | 'restrict' | 'suspend' | 'restore'): void {
  if (!canManage.value) return
  actionForm.starts_at = ''
  actionForm.expires_at = ''
  actionForm.is_unlimited = kind === 'suspend' || kind === 'restrict'
  actionForm.reason = ''
  actionForm.internal_notes = ''
  actionModal.value = kind
}

function toIso(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

async function submitAction(): Promise<void> {
  if (!actionModal.value || selectedId.value == null) return
  actionLoading.value = true
  try {
    const payload = {
      starts_at: toIso(actionForm.starts_at),
      expires_at: toIso(actionForm.expires_at),
      is_unlimited: actionForm.is_unlimited,
      reason: actionForm.reason || null,
      internal_notes: actionForm.internal_notes || null,
    }
    if (actionModal.value === 'grant') await grantTenantAiAccess(selectedId.value, payload)
    if (actionModal.value === 'restrict') await restrictTenantAiAccess(selectedId.value, payload)
    if (actionModal.value === 'suspend') await suspendTenantAiAccess(selectedId.value, { reason: payload.reason, internal_notes: payload.internal_notes, is_unlimited: payload.is_unlimited })
    if (actionModal.value === 'restore') await restoreTenantAiAccess(selectedId.value, { reason: payload.reason, internal_notes: payload.internal_notes })
    toast.success(t('state.saved'))
    actionModal.value = null
    await Promise.all([load(), loadDetail()])
  } catch (caught) {
    toast.error(err(caught))
  } finally {
    actionLoading.value = false
  }
}

async function revokeControl(control: TenantAiControl): Promise<void> {
  if (selectedId.value == null || !canManage.value) return
  try {
    await revokeTenantAiAccessControl(selectedId.value, control.id, {})
    toast.success(t('state.saved'))
    await Promise.all([load(), loadDetail()])
  } catch (caught) {
    toast.error(err(caught))
  }
}

watch(debouncedSearch, () => void load())
watch(selectedId, () => void loadDetail())
onMounted(load)

const effective = computed(() => detail.value?.effective ?? null)
const usage = computed(() => detail.value?.usage ?? null)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('aiAdmin.tenants.title')" :description="t('aiAdmin.tenants.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :disabled="loading" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert tone="info" :title="t('aiAdmin.tenants.infoTitle')">
      {{ t('aiAdmin.tenants.infoBody') }}
    </BaseAlert>

    <div class="grid gap-6 lg:grid-cols-2">
      <BaseCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-sm font-semibold text-ink">{{ t('aiAdmin.tenants.listTitle') }}</h2>
            <BaseInput v-model="search" :placeholder="t('action.search')" class="w-56" />
          </div>
        </template>

        <BaseAlert v-if="error" tone="danger" :title="t('error.title')">{{ error }}</BaseAlert>
        <div v-else-if="loading" class="space-y-2 p-4"><BaseSkeleton block height="h-10" v-for="i in 6" :key="i" /></div>
        <BaseEmptyState v-else-if="rows.length === 0" :title="t('common.noResults')" />
        <BaseTable v-else :columns="columns" :rows="rows" row-key="id">
          <template #cell-tenant="{ row }">
            <button class="text-start" @click="selectedId = row.id">
              <p class="font-medium text-ink" :class="selectedId === row.id ? 'underline' : ''">{{ row.name }}</p>
              <p class="text-caption text-muted">{{ row.slug }}</p>
            </button>
          </template>
          <template #cell-status="{ row }">
            <BaseBadge :tone="stateTone(row.ai.available, row.ai.reason)" dot>
              {{ row.ai.available ? t('aiAdmin.tenants.available') : t('aiAdmin.tenants.unavailable') }}
            </BaseBadge>
          </template>
          <template #cell-reason="{ row }">
            <span class="text-caption text-muted">{{ reasonLabel(row.ai.reason) }}</span>
          </template>
          <template #cell-controls="{ row }">{{ row.controls_count }}</template>
          <template #cell-actions="{ row }">
            <BaseButton size="sm" variant="ghost" @click="selectedId = row.id">{{ t('action.view') }}</BaseButton>
          </template>
        </BaseTable>
      </BaseCard>

      <BaseCard>
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-sm font-semibold text-ink">{{ t('aiAdmin.tenants.detailTitle') }}</h2>
            <div v-if="detail && canManage" class="flex flex-wrap gap-2">
              <BaseButton size="sm" variant="secondary" @click="openAction('grant')">{{ t('aiAdmin.tenants.grant') }}</BaseButton>
              <BaseButton size="sm" variant="secondary" @click="openAction('restrict')">{{ t('aiAdmin.tenants.restrict') }}</BaseButton>
              <BaseButton size="sm" variant="danger" @click="openAction('suspend')">{{ t('aiAdmin.tenants.suspend') }}</BaseButton>
              <BaseButton size="sm" variant="ghost" @click="openAction('restore')">{{ t('aiAdmin.tenants.restore') }}</BaseButton>
            </div>
          </div>
        </template>

        <BaseEmptyState v-if="selectedId == null" :title="t('aiAdmin.tenants.selectTenant')" />
        <div v-else-if="detailLoading" class="space-y-2 p-4"><BaseSkeleton block height="h-8" v-for="i in 5" :key="i" /></div>
        <BaseAlert v-else-if="detailError" tone="danger" :title="t('error.title')">{{ detailError }}</BaseAlert>
        <div v-else-if="detail" class="space-y-4">
          <div class="grid gap-3 sm:grid-cols-2">
            <div class="rounded-lg border border-line p-3">
              <p class="text-caption text-muted">{{ t('aiAdmin.tenants.effectiveStatus') }}</p>
              <p class="mt-1 flex items-center gap-2 font-medium text-ink">
                <BaseBadge :tone="effective?.available ? 'success' : 'danger'" dot>
                  {{ effective?.available ? t('aiAdmin.tenants.available') : t('aiAdmin.tenants.unavailable') }}
                </BaseBadge>
              </p>
              <p class="mt-1 text-caption text-muted">{{ reasonLabel(effective?.reason) }} · {{ effective?.source || '—' }}</p>
              <dl class="mt-2 space-y-1 text-caption text-muted">
                <div class="flex justify-between gap-2"><dt>{{ t('aiAdmin.tenants.subscription') }}</dt><dd class="text-ink">{{ effective?.subscription?.entitled ? t('common.enabled') : t('common.disabled') }}<span v-if="effective?.subscription?.effective_status"> · {{ effective.subscription.effective_status }}</span></dd></div>
                <div class="flex justify-between gap-2"><dt>{{ t('aiAdmin.tenants.tenantPreference') }}</dt><dd class="text-ink">{{ effective?.tenant_preference?.enabled === false ? t('common.disabled') : t('common.enabled') }}</dd></div>
              </dl>
            </div>
            <div class="rounded-lg border border-line p-3">
              <p class="text-caption text-muted">{{ t('aiAdmin.tenants.usage30d') }}</p>
              <p class="mt-1 text-sm text-ink">{{ formatNumber(usage?.requests ?? 0) }} {{ t('aiAdmin.tenants.requests') }}</p>
              <p class="text-caption text-muted">{{ formatNumber(usage?.failures ?? 0) }} {{ t('aiAdmin.tenants.failures') }} · {{ formatNumber(usage?.tokens ?? 0) }} {{ t('aiAdmin.tenants.tokens') }}</p>
              <p v-if="usage?.estimated_cost_usd != null" class="mt-1 text-caption text-muted">{{ t('aiAdmin.tenants.estimatedCost') }}: ${{ formatNumber(usage.estimated_cost_usd) }}</p>
            </div>
          </div>

          <div v-if="usage?.recent_failures?.length">
            <h3 class="mb-2 text-sm font-semibold text-ink">{{ t('aiAdmin.tenants.recentErrors') }}</h3>
            <ul class="divide-y divide-line rounded-lg border border-line">
              <li v-for="f in usage.recent_failures" :key="f.id" class="p-3 text-sm">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-medium text-ink">{{ f.feature || t('common.none') }}</span>
                  <span class="text-caption text-muted">{{ f.created_at ? formatDateTime(f.created_at) : '—' }}</span>
                </div>
                <p class="mt-1 text-caption text-danger-700">{{ f.error_code || f.error_message || t('common.unknown') }}</p>
              </li>
            </ul>
          </div>

          <div>
            <h3 class="mb-2 text-sm font-semibold text-ink">{{ t('aiAdmin.tenants.history') }}</h3>
            <div v-if="detail.controls.length === 0" class="text-caption text-muted">{{ t('common.none') }}</div>
            <ul v-else class="divide-y divide-line rounded-lg border border-line">
              <li v-for="control in detail.controls" :key="control.id" class="p-3 text-sm">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <BaseBadge size="sm" :tone="control.action === 'grant' ? 'success' : control.action === 'restore' ? 'info' : 'danger'">{{ control.action }}</BaseBadge>
                    <BaseBadge size="sm" tone="neutral">{{ control.status }}</BaseBadge>
                    <span v-if="control.effective" class="text-caption text-success-700">{{ t('aiAdmin.tenants.effectiveNow') }}</span>
                  </div>
                  <BaseButton v-if="canManage && !['revoked','expired','superseded'].includes(control.status)" size="sm" variant="ghost" @click="revokeControl(control)">{{ t('aiAdmin.tenants.revoke') }}</BaseButton>
                </div>
                <p class="mt-1 text-caption text-muted">
                  {{ control.starts_at ? formatDateTime(control.starts_at) : t('common.now') }}
                  →
                  {{ control.is_unlimited ? t('aiAdmin.tenants.unlimited') : (control.expires_at ? formatDateTime(control.expires_at) : t('common.none')) }}
                </p>
                <p v-if="control.reason" class="mt-1 text-caption text-ink">{{ control.reason }}</p>
              </li>
            </ul>
          </div>
        </div>
      </BaseCard>
    </div>

    <BaseModal :open="actionModal !== null" :title="t(`aiAdmin.tenants.${actionModal || 'grant'}`)" @close="actionModal = null">
      <div class="space-y-3">
        <BaseAlert v-if="actionModal === 'suspend' || actionModal === 'restrict'" tone="warning" :title="t('aiAdmin.tenants.impactTitle')">
          {{ t('aiAdmin.tenants.impactBody') }}
        </BaseAlert>
        <div v-if="actionModal === 'grant' || actionModal === 'restrict'" class="grid gap-3 sm:grid-cols-2">
          <BaseInput v-model="actionForm.starts_at" type="datetime-local" :label="t('aiAdmin.tenants.startsAt')" />
          <BaseInput v-model="actionForm.expires_at" type="datetime-local" :label="t('aiAdmin.tenants.expiresAt')" :disabled="actionForm.is_unlimited" />
        </div>
        <label v-if="actionModal !== 'restore'" class="flex items-center gap-2 text-sm">
          <input v-model="actionForm.is_unlimited" type="checkbox" />
          {{ t('aiAdmin.tenants.unlimited') }}
        </label>
        <BaseTextarea v-model="actionForm.reason" :label="t('aiAdmin.tenants.reasonField')" :rows="3" />
        <BaseTextarea v-model="actionForm.internal_notes" :label="t('aiAdmin.tenants.internalNotes')" :rows="2" />
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <BaseButton variant="ghost" @click="actionModal = null">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :loading="actionLoading" @click="submitAction">{{ t('action.confirm') }}</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
