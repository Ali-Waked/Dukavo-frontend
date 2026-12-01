<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { CircleDollarSign, Pencil, Plus, RefreshCw, Trash2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { usePermissions } from '@/composables/usePermissions'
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
import {
  createPlatformConnectPricingRule,
  deletePlatformConnectPricingRule,
  fetchPlatformConnectPricingRules,
  updatePlatformConnectPricingRule,
} from '@/services/connectService'
import type { ConnectPricingRule, ConnectPricingRulePayload, ConnectPricingVerificationStatus } from '@/types/connect'

const { t } = useI18n()
const { can } = usePermissions()

const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const rules = ref<ConnectPricingRule[]>([])
const modalOpen = ref(false)
const editing = ref<ConnectPricingRule | null>(null)

const canManage = computed(() => can('integrations_admin.manage'))

const form = reactive({
  provider: '',
  operation: '',
  model: '',
  unit: 'request',
  currency: 'USD',
  unit_price: '',
  effective_from: '',
  effective_until: '',
  source_url: '',
  verification_status: 'unknown' as ConnectPricingVerificationStatus,
  version: '1',
  last_verified_at: '',
  is_active: true,
  notes: '',
})

const statusOptions = computed(() => [
  { value: 'unknown', label: t('connect.pricing.status.unknown') },
  { value: 'unverified', label: t('connect.pricing.status.unverified') },
  { value: 'verified', label: t('connect.pricing.status.verified') },
])

function resetForm(rule?: ConnectPricingRule | null): void {
  editing.value = rule ?? null
  form.provider = rule?.provider ?? ''
  form.operation = rule?.operation ?? ''
  form.model = rule?.model ?? ''
  form.unit = rule?.unit ?? 'request'
  form.currency = rule?.currency ?? 'USD'
  form.unit_price = rule?.unit_price === null || rule?.unit_price === undefined ? '' : String(rule.unit_price)
  form.effective_from = rule?.effective_from?.slice(0, 16) ?? ''
  form.effective_until = rule?.effective_until?.slice(0, 16) ?? ''
  form.source_url = rule?.source_url ?? ''
  form.verification_status = rule?.verification_status ?? 'unknown'
  form.version = String(rule?.version ?? 1)
  form.last_verified_at = rule?.last_verified_at?.slice(0, 16) ?? ''
  form.is_active = rule?.is_active ?? true
  form.notes = rule?.notes ?? ''
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const response = await fetchPlatformConnectPricingRules()
    rules.value = response.rules
  } catch (e: any) {
    error.value = e?.message ?? 'Failed to load pricing rules.'
  } finally {
    loading.value = false
  }
}

function openCreate(): void {
  resetForm(null)
  modalOpen.value = true
}

function openEdit(rule: ConnectPricingRule): void {
  resetForm(rule)
  modalOpen.value = true
}

function normalizePayload(): ConnectPricingRulePayload {
  const unitPrice = form.unit_price === '' || form.unit_price === null || form.unit_price === undefined
    ? null
    : Number(form.unit_price)
  return {
    provider: form.provider.trim(),
    operation: form.operation.trim(),
    model: form.model?.trim() || null,
    unit: form.unit.trim(),
    currency: (form.currency || 'USD').trim().toUpperCase(),
    unit_price: Number.isFinite(unitPrice as number) ? unitPrice : null,
    effective_from: form.effective_from || null,
    effective_until: form.effective_until || null,
    source_url: form.source_url?.trim() || null,
    verification_status: form.verification_status,
    version: Math.max(1, Number(form.version || 1)),
    last_verified_at: form.last_verified_at || null,
    is_active: !!form.is_active,
    notes: form.notes?.trim() || null,
  }
}

async function save(): Promise<void> {
  saving.value = true
  error.value = null
  try {
    const payload = normalizePayload()
    if (editing.value) {
      await updatePlatformConnectPricingRule(editing.value.id, payload)
    } else {
      await createPlatformConnectPricingRule(payload)
    }
    modalOpen.value = false
    await load()
  } catch (e: any) {
    error.value = e?.response?.data?.message ?? e?.message ?? 'Failed to save pricing rule.'
  } finally {
    saving.value = false
  }
}

async function remove(rule: ConnectPricingRule): Promise<void> {
  if (!confirm(t('connect.pricing.deleteConfirm'))) return
  error.value = null
  try {
    await deletePlatformConnectPricingRule(rule.id)
    await load()
  } catch (e: any) {
    error.value = e?.response?.data?.message ?? e?.message ?? 'Failed to delete pricing rule.'
  }
}

function statusVariant(status: string): 'default' | 'warning' | 'success' {
  if (status === 'verified') return 'success'
  if (status === 'unverified') return 'warning'
  return 'default'
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('connect.pricing.title')" :subtitle="t('connect.pricing.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" :loading="loading" @click="load">
          <RefreshCw class="h-4 w-4" />
          {{ t('connect.usage.refresh') }}
        </BaseButton>
        <BaseButton v-if="canManage" @click="openCreate">
          <Plus class="h-4 w-4" />
          {{ t('connect.pricing.add') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" variant="danger">{{ error }}</BaseAlert>

    <BaseSkeleton v-if="loading" class="h-64 w-full" />

    <BaseEmptyState
      v-else-if="rules.length === 0"
      :icon="CircleDollarSign"
      :title="t('connect.pricing.emptyTitle')"
      :description="t('connect.pricing.emptyBody')"
    />

    <div v-else class="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table class="min-w-full text-sm">
        <thead class="bg-[var(--color-surface-secondary)] text-left">
          <tr>
            <th class="px-4 py-3">{{ t('connect.pricing.provider') }}</th>
            <th class="px-4 py-3">{{ t('connect.pricing.operation') }}</th>
            <th class="px-4 py-3">{{ t('connect.pricing.model') }}</th>
            <th class="px-4 py-3">{{ t('connect.pricing.unit') }}</th>
            <th class="px-4 py-3">{{ t('connect.pricing.unitPrice') }}</th>
            <th class="px-4 py-3">{{ t('connect.pricing.verificationStatus') }}</th>
            <th class="px-4 py-3">{{ t('connect.pricing.active') }}</th>
            <th class="px-4 py-3">{{ t('connect.pricing.version') }}</th>
            <th v-if="canManage" class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="rule in rules" :key="rule.id" class="border-t border-[var(--color-border)]">
            <td class="px-4 py-3 font-medium">{{ rule.provider }}</td>
            <td class="px-4 py-3">{{ rule.operation }}</td>
            <td class="px-4 py-3">{{ rule.model || '—' }}</td>
            <td class="px-4 py-3">{{ rule.unit }}</td>
            <td class="px-4 py-3">
              <span v-if="rule.unit_price !== null">{{ rule.unit_price }} {{ rule.currency }}</span>
              <span v-else class="text-[var(--color-text-muted)]">{{ t('connect.pricing.unknownCost') }}</span>
            </td>
            <td class="px-4 py-3">
              <BaseBadge :variant="statusVariant(rule.verification_status)">
                {{ t(`connect.pricing.status.${rule.verification_status}`) }}
              </BaseBadge>
            </td>
            <td class="px-4 py-3">{{ rule.is_active ? '✓' : '—' }}</td>
            <td class="px-4 py-3">v{{ rule.version }}</td>
            <td v-if="canManage" class="px-4 py-3">
              <div class="flex gap-2">
                <BaseButton size="sm" variant="ghost" @click="openEdit(rule)"><Pencil class="h-4 w-4" /></BaseButton>
                <BaseButton size="sm" variant="ghost" @click="remove(rule)"><Trash2 class="h-4 w-4" /></BaseButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal :open="modalOpen" :title="editing ? t('connect.pricing.edit') : t('connect.pricing.add')" @close="modalOpen = false">
      <div class="grid gap-4 md:grid-cols-2">
        <BaseInput v-model="form.provider" :label="t('connect.pricing.provider')" required />
        <BaseInput v-model="form.operation" :label="t('connect.pricing.operation')" required />
        <BaseInput v-model="form.model" :label="t('connect.pricing.model')" />
        <BaseInput v-model="form.unit" :label="t('connect.pricing.unit')" required />
        <BaseInput v-model="form.currency" :label="t('connect.pricing.currency')" />
        <BaseInput v-model="form.unit_price" type="number" min="0" step="0.000001" :label="t('connect.pricing.unitPrice')" />
        <BaseSelect v-model="form.verification_status" :label="t('connect.pricing.verificationStatus')" :options="statusOptions" />
        <BaseInput v-model="form.version" type="number" min="1" :label="t('connect.pricing.version')" />
        <BaseInput v-model="form.source_url" :label="t('connect.pricing.sourceUrl')" />
        <BaseInput v-model="form.last_verified_at" type="datetime-local" :label="t('connect.pricing.lastVerifiedAt')" />
        <BaseInput v-model="form.effective_from" type="datetime-local" :label="t('connect.pricing.effectiveFrom')" />
        <BaseInput v-model="form.effective_until" type="datetime-local" :label="t('connect.pricing.effectiveUntil')" />
        <div class="md:col-span-2">
          <BaseTextarea v-model="form.notes" :label="t('connect.pricing.notes')" :rows="3" />
        </div>
        <div class="md:col-span-2 flex items-center gap-2">
          <BaseSwitch v-model="form.is_active" />
          <span class="text-sm">{{ t('connect.pricing.active') }}</span>
        </div>
      </div>
      <template #footer>
        <BaseButton variant="secondary" @click="modalOpen = false">{{ t('connect.pricing.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="save">{{ t('connect.pricing.save') }}</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
