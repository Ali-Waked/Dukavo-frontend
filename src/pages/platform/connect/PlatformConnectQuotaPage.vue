<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RefreshCw, Save } from '@/components/icons'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { usePermissions } from '@/composables/usePermissions'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ConnectQuotaReport from '@/components/connect/ConnectQuotaReport.vue'
import {
  fetchPlatformConnectQuotaSettings,
  updatePlatformConnectQuotaSettings,
} from '@/services/connectService'
import { localized } from '@/utils/connect'
import type {
  ConnectQuotaSetting,
  ConnectQuotaSettingField,
  ConnectQuotaSettingsPayload,
} from '@/types/connect'

/**
 * Platform Connect quota console.
 *
 * The form writes only registered runtime settings through the audited backend
 * service. A plan can narrow the resulting caps but cannot raise them here, and
 * no value in this page is treated as billing evidence.
 */
const { t, locale } = useI18n()
const { can } = usePermissions()

const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const settings = ref<ConnectQuotaSetting[]>([])

const numericFields = [
  'warning_ratio',
  'reservation_ttl_seconds',
  'default_daily_events',
  'default_daily_tokens',
  'default_daily_cost_usd',
  'default_monthly_cost_usd',
  'default_per_user_daily_events',
  'default_per_store_daily_events',
] as const satisfies readonly ConnectQuotaSettingField[]

const form = reactive<{
  enforcement_enabled: boolean
  warning_ratio: string
  reservation_ttl_seconds: string
  default_daily_events: string
  default_daily_tokens: string
  default_daily_cost_usd: string
  default_monthly_cost_usd: string
  default_per_user_daily_events: string
  default_per_store_daily_events: string
}>({
  enforcement_enabled: false,
  warning_ratio: '0.8',
  reservation_ttl_seconds: '60',
  default_daily_events: '0',
  default_daily_tokens: '0',
  default_daily_cost_usd: '0',
  default_monthly_cost_usd: '0',
  default_per_user_daily_events: '0',
  default_per_store_daily_events: '0',
})

const arabic = computed(() => locale.value === 'ar')
const canManage = computed(() => can('integrations_admin.manage'))

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function settingFor(field: ConnectQuotaSettingField): ConnectQuotaSetting | undefined {
  return settings.value.find((setting) => setting.field === field)
}

function labelFor(field: ConnectQuotaSettingField): string {
  const setting = settingFor(field)
  return setting ? localized(setting.label, setting.label_ar, arabic.value) : field
}

function hintFor(field: ConnectQuotaSettingField): string | undefined {
  const setting = settingFor(field)
  if (setting === undefined) {
    return undefined
  }

  return localized(setting.description, setting.description_ar, arabic.value) || undefined
}

function disabledFor(field: ConnectQuotaSettingField): boolean {
  return !canManage.value || saving.value || settingFor(field)?.editable === false
}

function setForm(rows: ConnectQuotaSetting[]): void {
  settings.value = rows

  for (const row of rows) {
    if (row.field === 'enforcement_enabled') {
      form.enforcement_enabled = Boolean(row.value)
    } else {
      form[row.field] = String(row.value ?? 0)
    }
  }
}

function numberFor(field: (typeof numericFields)[number]): number {
  return Number(form[field])
}

function validate(): boolean {
  for (const field of numericFields) {
    const value = numberFor(field)

    if (!Number.isFinite(value) || value < 0) {
      error.value = t('connect.quota.settings.invalidValue')
      return false
    }

    if (field === 'warning_ratio' && value > 1) {
      error.value = t('connect.quota.settings.invalidValue')
      return false
    }

    if (field === 'reservation_ttl_seconds' && value < 30) {
      error.value = t('connect.quota.settings.invalidValue')
      return false
    }
  }

  error.value = null
  return true
}

function payload(): ConnectQuotaSettingsPayload {
  return {
    enforcement_enabled: Boolean(form.enforcement_enabled),
    warning_ratio: numberFor('warning_ratio'),
    reservation_ttl_seconds: numberFor('reservation_ttl_seconds'),
    default_daily_events: numberFor('default_daily_events'),
    default_daily_tokens: numberFor('default_daily_tokens'),
    default_daily_cost_usd: numberFor('default_daily_cost_usd'),
    default_monthly_cost_usd: numberFor('default_monthly_cost_usd'),
    default_per_user_daily_events: numberFor('default_per_user_daily_events'),
    default_per_store_daily_events: numberFor('default_per_store_daily_events'),
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const response = await fetchPlatformConnectQuotaSettings()
    setForm(response.settings)
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  if (!canManage.value || !validate()) {
    return
  }

  saving.value = true
  error.value = null
  notice.value = null

  try {
    const response = await updatePlatformConnectQuotaSettings(payload())
    setForm(response.settings)
    notice.value = t('connect.quota.settings.saved')
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

function stepFor(field: (typeof numericFields)[number]): string {
  return field === 'warning_ratio' || field.startsWith('default_daily_cost_') || field.startsWith('default_monthly_cost_')
    ? '0.01'
    : '1'
}

function maxFor(field: (typeof numericFields)[number]): number | undefined {
  if (field === 'warning_ratio') {
    return 1
  }

  return undefined
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('connect.platformQuota.title')" :description="t('connect.platformQuota.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.quota.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      {{ error }}
    </BaseAlert>
    <BaseAlert v-if="notice" tone="success" dismissible @dismiss="notice = null">
      {{ notice }}
    </BaseAlert>
    <BaseAlert tone="info">
      {{ t('connect.quota.estimateNotice') }}
    </BaseAlert>

    <section class="panel space-y-4 p-5">
      <div>
        <h2 class="text-h4 font-semibold text-ink">{{ t('connect.quota.settingsTitle') }}</h2>
        <p class="mt-1 text-small text-muted">{{ t('connect.quota.settingsBody') }}</p>
      </div>

      <BaseAlert v-if="!canManage" tone="warning">
        {{ t('connect.quota.settings.manageOnly') }}
      </BaseAlert>

      <BaseSkeleton v-if="loading" :rows="4" />

      <template v-else>
        <BaseSwitch
          v-model="form.enforcement_enabled"
          :label="labelFor('enforcement_enabled')"
          :hint="hintFor('enforcement_enabled')"
          :disabled="disabledFor('enforcement_enabled')"
        />

        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <BaseInput
            v-for="field in numericFields"
            :key="field"
            v-model="form[field]"
            type="number"
            min="0"
            :max="maxFor(field)"
            :step="stepFor(field)"
            :label="labelFor(field)"
            :hint="hintFor(field)"
            :disabled="disabledFor(field)"
            placeholder=" "
          />
        </div>

        <div class="flex justify-end">
          <BaseButton v-if="canManage" :icon="Save" :loading="saving" @click="save">
            {{ t('connect.quota.settings.save') }}
          </BaseButton>
        </div>
      </template>
    </section>

    <ConnectQuotaReport mode="platform" />
  </div>
</template>
