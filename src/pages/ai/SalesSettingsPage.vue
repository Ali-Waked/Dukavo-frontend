<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchSalesAgentSettings, updateSalesAgentSettings } from '@/services/aiService'
import { fetchStores } from '@/services/storeService'
import type { AiSalesAgentSettings, AiSalesConfirmationMode } from '@/types/ai'
import type { Store } from '@/types/catalogue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { Bot, RefreshCw, Save, ShieldCheck } from '@/components/icons'

/**
 * Per-store configuration for the AI sales agent.
 *
 * A workspace can run several stores with different audiences, so the choice
 * of who confirms an order, how long stock stays held and whether the agent may
 * answer on its own belongs to the store, not the workspace. Everything shown
 * here is the server's resolved value: the platform flag and the plan have
 * already narrowed the store's raw choices, and the form can only write within
 * those bounds.
 */

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('ai_sales.manage'))

const stores = ref<Store[]>([])
const storeId = ref('')
const agent = ref<AiSalesAgentSettings | null>(null)
const loadingStores = ref(true)
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)

const form = ref({
  order_confirmation_mode: 'merchant_approval' as AiSalesConfirmationMode,
  reservation_ttl_minutes: '30',
  auto_reply_enabled: false,
  offer_alternatives: true,
  collect_customer_details: true,
})

const storeOptions = computed(() =>
  stores.value.map((store) => ({ value: String(store.id), label: store.name })),
)

const modeOptions = computed(() => [
  { value: 'merchant_approval', label: tDynamic('ai.salesMode', 'merchant_approval') },
  { value: 'customer_confirmation', label: tDynamic('ai.salesMode', 'customer_confirmation') },
])

const platformDisabled = computed(() => agent.value !== null && !agent.value.platform_enabled)
const agentDisabled = computed(() => agent.value !== null && !agent.value.enabled)

function messageFor(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }

  return t('error.title')
}

function applySettings(settings: AiSalesAgentSettings): void {
  agent.value = settings
  form.value = {
    order_confirmation_mode: settings.order_confirmation_mode,
    reservation_ttl_minutes: String(settings.reservation_ttl_minutes),
    auto_reply_enabled: settings.auto_reply_requested,
    offer_alternatives: settings.offer_alternatives,
    collect_customer_details: settings.collect_customer_details,
  }
}

async function loadStores(): Promise<void> {
  loadingStores.value = true

  try {
    stores.value = await fetchStores()
    storeId.value = stores.value[0] ? String(stores.value[0].id) : ''
  } catch (caught) {
    error.value = messageFor(caught)
  } finally {
    loadingStores.value = false
  }
}

async function load(): Promise<void> {
  if (storeId.value === '') return

  loading.value = true
  error.value = null

  try {
    applySettings(await fetchSalesAgentSettings(Number(storeId.value)))
  } catch (caught) {
    agent.value = null
    error.value = messageFor(caught)
  } finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  if (!canManage.value || storeId.value === '' || saving.value) return

  saving.value = true
  error.value = null

  try {
    const settings = await updateSalesAgentSettings(Number(storeId.value), {
      order_confirmation_mode: form.value.order_confirmation_mode,
      reservation_ttl_minutes: Number(form.value.reservation_ttl_minutes),
      auto_reply_enabled: form.value.auto_reply_enabled,
      offer_alternatives: form.value.offer_alternatives,
      collect_customer_details: form.value.collect_customer_details,
    })

    applySettings(settings)
    toast.success(t('ai.salesSettings.saved'))
  } catch (caught) {
    error.value = messageFor(caught)
  } finally {
    saving.value = false
  }
}

watch(storeId, () => {
  void load()
})

onMounted(async () => {
  await loadStores()

  if (storeId.value !== '') {
    await load()
  }
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('ai.salesSettings.title')" :description="t('ai.salesSettings.description')">
      <template #actions>
        <BaseSelect
          v-if="storeOptions.length > 0"
          v-model="storeId"
          :options="storeOptions"
          :aria-label="t('ai.salesSettings.store')"
          class="w-56"
        />
        <BaseButton
          v-if="agent"
          :icon="Save"
          :loading="saving"
          :disabled="!canManage || saving || agentDisabled"
          @click="save"
        >
          {{ t('action.saveChanges') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton
          v-if="storeId !== ''"
          size="sm"
          variant="secondary"
          :icon="RefreshCw"
          @click="load"
        >
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <BaseAlert v-if="!canManage" tone="info">
      {{ t('ai.salesSettings.readOnly') }}
    </BaseAlert>

    <div v-if="loadingStores || loading" class="space-y-3">
      <BaseSkeleton height="h-8" block />
      <BaseSkeleton height="h-48" block />
    </div>

    <BaseEmptyState
      v-else-if="storeOptions.length === 0"
      :icon="Bot"
      :title="t('ai.salesSettings.noStoresTitle')"
      :description="t('ai.salesSettings.noStores')"
    />

    <template v-else-if="agent">
      <BaseAlert v-if="platformDisabled" tone="warning" :title="t('ai.salesSettings.platformOffTitle')">
        {{ t('ai.salesSettings.platformOff') }}
      </BaseAlert>

      <BaseAlert v-else-if="agentDisabled" tone="warning" :title="t('ai.salesSettings.planOffTitle')">
        {{ t('ai.salesSettings.planOff') }}
      </BaseAlert>

      <section class="rounded-xl border border-line bg-surface p-4 shadow-sm">
        <div class="flex flex-wrap items-center gap-2">
          <ShieldCheck class="size-4 text-muted" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('ai.salesSettings.decisionTitle') }}</h2>
          <BaseBadge :tone="agent.enabled ? 'success' : 'neutral'" size="sm">
            {{ agent.enabled ? t('ai.salesSettings.active') : t('ai.salesSettings.inactive') }}
          </BaseBadge>
        </div>
        <p class="mt-1 text-small text-muted">{{ t('ai.salesSettings.decisionHint') }}</p>

        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <BaseSelect
            v-model="form.order_confirmation_mode"
            :label="t('ai.salesSettings.mode')"
            :options="modeOptions"
            :hint="t('ai.salesSettings.modeHint')"
            :disabled="!canManage || agentDisabled"
          />
          <BaseInput
            v-model="form.reservation_ttl_minutes"
            type="number"
            min="5"
            max="1440"
            :label="t('ai.salesSettings.ttl')"
            :hint="t('ai.salesSettings.ttlHint')"
            :disabled="!canManage || agentDisabled"
          />
        </div>
      </section>

      <section class="rounded-xl border border-line bg-surface p-4 shadow-sm">
        <h2 class="text-h4 font-semibold text-ink">{{ t('ai.salesSettings.behaviourTitle') }}</h2>
        <p class="mt-1 text-small text-muted">{{ t('ai.salesSettings.behaviourHint') }}</p>

        <div class="mt-4 space-y-4">
          <BaseCheckbox
            v-model="form.auto_reply_enabled"
            :label="t('ai.salesSettings.autoReply')"
            :hint="
              agent.can_auto_reply
                ? t('ai.salesSettings.autoReplyHint')
                : t('ai.salesSettings.autoReplyUnavailable')
            "
            :disabled="!canManage || agentDisabled || !agent.can_auto_reply"
          />

          <BaseCheckbox
            v-model="form.offer_alternatives"
            :label="t('ai.salesSettings.alternatives')"
            :hint="t('ai.salesSettings.alternativesHint')"
            :disabled="!canManage || agentDisabled"
          />

          <BaseCheckbox
            v-model="form.collect_customer_details"
            :label="t('ai.salesSettings.collectDetails')"
            :hint="t('ai.salesSettings.collectDetailsHint')"
            :disabled="!canManage || agentDisabled"
          />
        </div>
      </section>

      <section class="rounded-xl border border-line bg-surface p-4 shadow-sm">
        <h2 class="text-h4 font-semibold text-ink">{{ t('ai.salesSettings.capabilitiesTitle') }}</h2>
        <p class="mt-1 text-small text-muted">{{ t('ai.salesSettings.capabilitiesHint') }}</p>
        <ul class="mt-3 flex flex-wrap gap-2">
          <li v-for="capability in agent.capabilities" :key="capability">
            <BaseBadge tone="neutral" size="sm">
              {{ tDynamic('ai.salesCapability', capability) }}
            </BaseBadge>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
