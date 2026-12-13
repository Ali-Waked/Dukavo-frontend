<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ArrowLeftRight, RefreshCw, Save } from '@/components/icons'
import MerchantStoreSelector from '@/components/storefront/MerchantStoreSelector.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useMerchantStore } from '@/composables/useMerchantStore'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchCategories } from '@/services/categoryService'
import { fetchReturnPolicy, updateReturnPolicy } from '@/services/returnService'
import type { Category } from '@/types/catalogue'
import type {
  ReturnItemCondition,
  ReturnPolicyResponse,
  ReturnPolicySettings,
} from '@/types/returns'

/**
 * The return policy of one store.
 *
 * The installation sets the outer boundary (longest window, allowed restock
 * conditions, whether exchanges exist at all); this screen can only narrow it.
 * The server refuses an out-of-range value instead of clamping it, so the
 * message the merchant sees matches what was actually saved.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const {
  stores,
  selectedId,
  loading: storesLoading,
  error: storesError,
  load: loadStores,
} = useMerchantStore()

const canManage = computed(() => auth.can('returns.manage'))

const resource = ref<ReturnPolicyResponse | null>(null)
const categories = ref<Category[]>([])
const loading = ref(false)
const loadError = ref<string | null>(null)
const saving = ref(false)
const saveError = ref<string | null>(null)

const form = reactive({
  enabled: true,
  window_days: '14',
  require_approval: true,
  allow_exchanges: true,
  shipping_responsibility: 'customer' as string,
  excluded_category_ids: [] as number[],
  restock_conditions: [] as ReturnItemCondition[],
})

const disabled = computed(() => !canManage.value || saving.value)

const shippingOptions = computed(() => [
  { value: 'customer', label: t('returns.shippingResponsibility.customer') },
  { value: 'merchant', label: t('returns.shippingResponsibility.merchant') },
])

function apply(settings: ReturnPolicySettings): void {
  form.enabled = settings.enabled
  form.window_days = String(settings.window_days)
  form.require_approval = settings.require_approval
  form.allow_exchanges = settings.allow_exchanges
  form.shipping_responsibility = settings.shipping_responsibility
  form.excluded_category_ids = [...settings.excluded_category_ids]
  form.restock_conditions = [...settings.restock_conditions]
}

function messageOf(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }
  return t('error.title')
}

async function load(): Promise<void> {
  const storeId = selectedId.value
  if (storeId === '') {
    resource.value = null
    return
  }

  loading.value = true
  loadError.value = null
  saveError.value = null

  try {
    const [policy, catalogue] = await Promise.all([
      fetchReturnPolicy(storeId),
      categories.value.length > 0
        ? Promise.resolve(categories.value)
        : fetchCategories({ includeInactive: true }),
    ])

    resource.value = policy
    categories.value = catalogue
    apply(policy.settings)
  } catch (caught) {
    resource.value = null
    loadError.value = messageOf(caught)
  } finally {
    loading.value = false
  }
}

function toggleCategory(id: number, selected: boolean): void {
  const next = new Set(form.excluded_category_ids)
  if (selected) {
    next.add(id)
  } else {
    next.delete(id)
  }
  form.excluded_category_ids = [...next]
}

function toggleCondition(condition: ReturnItemCondition, selected: boolean): void {
  const next = new Set(form.restock_conditions)
  if (selected) {
    next.add(condition)
  } else {
    next.delete(condition)
  }
  form.restock_conditions = [...next]
}

function conditionLabel(condition: string): string {
  return t(`returns.condition.${condition}` as Parameters<typeof t>[0])
}

async function save(): Promise<void> {
  if (!resource.value) return

  saving.value = true
  saveError.value = null

  try {
    const updated = await updateReturnPolicy(resource.value.store_id, {
      enabled: form.enabled,
      window_days: Number(form.window_days),
      require_approval: form.require_approval,
      allow_exchanges: form.allow_exchanges,
      shipping_responsibility: form.shipping_responsibility as ReturnPolicySettings['shipping_responsibility'],
      excluded_category_ids: form.excluded_category_ids,
      restock_conditions: form.restock_conditions,
    })

    resource.value = { ...resource.value, settings: updated.settings }
    apply(updated.settings)
    toast.success(t('returns.policy.saved'))
  } catch (caught) {
    saveError.value = messageOf(caught)
  } finally {
    saving.value = false
  }
}

watch(selectedId, () => void load())

onMounted(async () => {
  await loadStores()
  await load()
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('returns.policy.title')" :description="t('returns.policy.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="ArrowLeftRight" to="/returns">
          {{ t('returns.title') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="storesError" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ storesError }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="loadStores">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <MerchantStoreSelector
      v-model="selectedId"
      :stores="stores"
      :loading="storesLoading"
      :hint="t('returns.policy.storeHint')"
    />

    <div v-if="loading" class="surface p-5">
      <BaseSkeleton :rows="6" height="h-5" />
    </div>

    <BaseAlert v-else-if="loadError" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ loadError }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <BaseEmptyState
      v-else-if="!resource"
      :title="t('returns.policy.noStoreTitle')"
      :description="t('returns.policy.noStoreBody')"
    />

    <form v-else class="space-y-5" @submit.prevent="save">
      <BaseAlert v-if="saveError" tone="danger" :title="t('error.title')">
        {{ saveError }}
      </BaseAlert>

      <BaseAlert v-if="!canManage" tone="info">
        {{ t('returns.policy.readOnly') }}
      </BaseAlert>

      <section class="surface space-y-5 p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('returns.policy.general') }}</h2>

        <BaseSwitch
          v-model="form.enabled"
          :label="t('returns.policy.enabled')"
          :hint="t('returns.policy.enabledHint')"
          :disabled="disabled"
        />

        <BaseSwitch
          v-model="form.require_approval"
          :label="t('returns.policy.requireApproval')"
          :hint="t('returns.policy.requireApprovalHint')"
          :disabled="disabled"
        />

        <BaseSwitch
          v-model="form.allow_exchanges"
          :label="t('returns.policy.allowExchanges')"
          :hint="t('returns.policy.allowExchangesHint')"
          :disabled="disabled || !resource.installation_allows_exchanges"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="form.window_days"
            type="number"
            min="1"
            :max="resource.max_window_days"
            :label="t('returns.policy.windowDays')"
            :hint="t('returns.policy.windowHint', { max: resource.max_window_days })"
            :disabled="disabled"
          />

          <BaseSelect
            v-model="form.shipping_responsibility"
            :label="t('returns.policy.shipping')"
            :options="shippingOptions"
            :disabled="disabled"
          />
        </div>
      </section>

      <section class="surface space-y-4 p-5">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('returns.policy.restock') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('returns.policy.restockHint') }}</p>
        </div>

        <BaseCheckbox
          v-for="condition in resource.allowed_restock_conditions"
          :key="condition"
          :model-value="form.restock_conditions.includes(condition)"
          :label="conditionLabel(condition)"
          :disabled="disabled"
          @update:model-value="toggleCondition(condition, $event)"
        />
      </section>

      <section class="surface space-y-4 p-5">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('returns.policy.excludedCategories') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('returns.policy.excludedHint') }}</p>
        </div>

        <p v-if="categories.length === 0" class="text-sm text-muted">
          {{ t('returns.policy.noCategories') }}
        </p>

        <div v-else class="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          <BaseCheckbox
            v-for="category in categories"
            :key="category.id"
            :model-value="form.excluded_category_ids.includes(category.id)"
            :label="category.localized_name ?? category.name"
            :disabled="disabled"
            @update:model-value="toggleCategory(category.id, $event)"
          />
        </div>
      </section>

      <div v-if="canManage" class="flex justify-end">
        <BaseButton type="submit" :icon="Save" :loading="saving">
          {{ t('action.save') }}
        </BaseButton>
      </div>
    </form>
  </div>
</template>
