<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsStateNotice from '@/components/analytics/AnalyticsStateNotice.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { RefreshCw, Save } from '@/components/icons'
import { tDynamic, useI18n, type MessageKey } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchAnalyticsControlSettings,
  syncAnalyticsProvider,
  updateAnalyticsFeatures,
  updateAnalyticsRetention,
  updateAnalyticsState,
  updateAnalyticsTracking,
  updateAnalyticsProvider,
} from '@/services/platformAnalyticsService'
import { formatBytes, formatNumber } from '@/utils/format'
import type { AnalyticsControlSettings, AnalyticsStateSlug, AnalyticsProvider } from '@/types/platformAnalytics'

const { t } = useI18n()

const settings = ref<AnalyticsControlSettings | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const busy = ref('')

const state = ref<AnalyticsStateSlug>('enabled')
const features = reactive<Record<string, boolean>>({})
const requireConsent = ref(true)
const excludeInternal = ref(false)
const internalHeader = ref('')
const reportingTimezone = ref('UTC')
const retention = reactive<Record<string, number>>({})
const providerDrafts = reactive<Record<string, { enabled: boolean; config: Record<string, string> }>>({})

const providerFields: Record<string, string[]> = {
  first_party: [],
  cloudflare: ['beacon_token'],
  google_analytics: ['measurement_id'],
  umami: ['script_url', 'website_id'],
}

function failure(caught: unknown): string {
  return caught instanceof ApiError && caught.message
    ? caught.message
    : t('platform.analytics.settings.errors.load')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    settings.value = await fetchAnalyticsControlSettings()
    state.value = settings.value.control.state
    Object.keys(features).forEach((key) => delete features[key])
    Object.assign(features, settings.value.control.features)
    requireConsent.value = settings.value.control.require_consent
    excludeInternal.value = settings.value.control.exclude_internal
    internalHeader.value = settings.value.control.internal_header ?? ''
    reportingTimezone.value = settings.value.control.reporting_timezone
    Object.keys(retention).forEach((key) => delete retention[key])
    Object.assign(retention, settings.value.retention_days)
    Object.keys(providerDrafts).forEach((key) => delete providerDrafts[key])
    for (const provider of settings.value.providers) {
      providerDrafts[provider.name] = {
        enabled: provider.enabled,
        config: fieldsFor(provider),
      }
    }
  } catch (caught) {
    settings.value = null
    error.value = failure(caught)
  } finally {
    loading.value = false
  }
}

function fieldsFor(provider: AnalyticsProvider): Record<string, string> {
  const draft: Record<string, string> = {}
  for (const field of providerFields[provider.name] ?? []) {
    draft[field] = String(provider.config?.[field] ?? '')
  }
  return draft
}

async function run(key: string, action: () => Promise<unknown>, messageKey: MessageKey): Promise<void> {
  busy.value = key
  error.value = null
  notice.value = null
  try {
    await action()
    notice.value = t(messageKey)
    await load()
  } catch (caught) {
    error.value = failure(caught)
  } finally {
    busy.value = ''
  }
}

function saveState(): Promise<void> {
  return run('state', () => updateAnalyticsState(state.value), 'platform.analytics.settings.saved.state')
}

function saveFeatures(): Promise<void> {
  return run('features', () => updateAnalyticsFeatures({ ...features }), 'platform.analytics.settings.saved.features')
}

function saveTracking(): Promise<void> {
  return run('tracking', () => updateAnalyticsTracking({
    require_consent: requireConsent.value,
    exclude_internal: excludeInternal.value,
    internal_header: internalHeader.value || null,
    reporting_timezone: reportingTimezone.value,
  }), 'platform.analytics.settings.saved.tracking')
}

function saveRetention(): Promise<void> {
  return run('retention', () => updateAnalyticsRetention({ ...retention }), 'platform.analytics.settings.saved.retention')
}

function saveProvider(provider: AnalyticsProvider): Promise<void> {
  const draft = providerDrafts[provider.name]
  if (!draft) return Promise.resolve()
  return run(`provider:${provider.name}`, () => updateAnalyticsProvider(provider.name, {
    enabled: draft.enabled,
    config: draft.config,
  }), 'platform.analytics.settings.saved.provider')
}

function syncProvider(provider: AnalyticsProvider): Promise<void> {
  return run(`sync:${provider.name}`, () => syncAnalyticsProvider(provider.name), 'platform.analytics.settings.saved.sync')
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('pageTitle.platformAnalyticsSettings')" :description="t('platform.analytics.settings.description')">
      <template #actions>
        <BaseButton variant="secondary" size="sm" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('platform.analytics.shared.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <AnalyticsStateNotice :state="settings?.control.state" />
    <BaseAlert v-if="error" tone="danger" :title="t('platform.analytics.shared.error')">{{ error }}</BaseAlert>
    <BaseAlert v-if="notice" tone="success">{{ notice }}</BaseAlert>

    <template v-if="settings">
      <div class="grid gap-4 lg:grid-cols-2">
        <AnalyticsPanel :title="t('platform.analytics.settings.stateTitle')" :subtitle="t('platform.analytics.settings.stateHint')">
          <div class="space-y-4">
            <BaseSelect
              v-model="state"
              :label="t('platform.analytics.settings.state')"
              :options="settings.options.states.map((value) => ({ value, label: tDynamic('platform.analytics.state', value) }))"
            />
            <div class="flex justify-end">
              <BaseButton :loading="busy === 'state'" :icon="Save" @click="saveState">
                {{ t('platform.analytics.settings.save') }}
              </BaseButton>
            </div>
          </div>
        </AnalyticsPanel>

        <AnalyticsPanel :title="t('platform.analytics.settings.storageTitle')">
          <dl class="space-y-3 text-sm">
            <div class="flex justify-between gap-3">
              <dt class="text-muted">{{ t('platform.analytics.settings.totalRows') }}</dt>
              <dd class="font-semibold tabular-nums text-ink">{{ formatNumber(settings.storage.total_rows) }}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-muted">{{ t('platform.analytics.settings.bytes') }}</dt>
              <dd class="font-semibold tabular-nums text-ink">{{ formatBytes(settings.storage.bytes) }}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-muted">{{ t('platform.analytics.settings.generatedAt') }}</dt>
              <dd class="text-ink">{{ settings.storage.generated_at }}</dd>
            </div>
          </dl>
          <div class="mt-4">
            <AnalyticsDefinitionNote :text="settings.storage.byte_estimate_note" />
          </div>
        </AnalyticsPanel>
      </div>

      <AnalyticsPanel :title="t('platform.analytics.settings.featuresTitle')" :subtitle="t('platform.analytics.settings.featuresHint')">
        <div class="grid gap-4 md:grid-cols-2">
          <BaseSwitch
            v-for="feature in settings.options.features"
            :key="feature"
            v-model="features[feature]"
            :label="tDynamic('platform.analytics.feature', feature)"
          />
        </div>
        <div class="mt-5 flex justify-end">
          <BaseButton :loading="busy === 'features'" :icon="Save" @click="saveFeatures">
            {{ t('platform.analytics.settings.save') }}
          </BaseButton>
        </div>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.settings.trackingTitle')">
        <div class="space-y-5">
          <BaseSwitch v-model="requireConsent" :label="t('platform.analytics.settings.requireConsent')" :hint="t('platform.analytics.settings.requireConsentHint')" />
          <BaseSwitch v-model="excludeInternal" :label="t('platform.analytics.settings.excludeInternal')" />
          <label class="block space-y-1.5">
            <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.settings.internalHeader') }}</span>
            <input v-model="internalHeader" type="text" class="input-control" :placeholder="settings.control.internal_request_header" />
          </label>
          <label class="block space-y-1.5">
            <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.settings.timezone') }}</span>
            <input v-model="reportingTimezone" type="text" class="input-control" />
          </label>
          <div class="flex justify-end">
            <BaseButton :loading="busy === 'tracking'" :icon="Save" @click="saveTracking">
              {{ t('platform.analytics.settings.save') }}
            </BaseButton>
          </div>
        </div>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.settings.retentionTitle')" :subtitle="t('platform.analytics.settings.retentionHint')">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label v-for="days in Object.keys(settings.retention_days)" :key="days" class="space-y-1.5">
            <span class="block text-sm font-medium text-ink">{{ tDynamic('platform.analytics.retentionCategory', days) }}</span>
            <input v-model.number="retention[days]" type="number" min="1" class="input-control" />
          </label>
        </div>
        <div class="mt-5 flex justify-end">
          <BaseButton :loading="busy === 'retention'" :icon="Save" @click="saveRetention">
            {{ t('platform.analytics.settings.save') }}
          </BaseButton>
        </div>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.settings.providersTitle')" :subtitle="t('platform.analytics.settings.providersHint')">
        <div class="space-y-4">
          <div v-for="provider in settings.providers" :key="provider.name" class="rounded-xl border border-slate-200 p-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p class="font-semibold text-ink">{{ tDynamic('platform.analytics.provider', provider.name) }}</p>
                <p class="mt-0.5 text-xs text-muted">
                  {{ tDynamic('platform.analytics.aiStatus', provider.status) }}
                  <template v-if="provider.external"> · {{ t('platform.analytics.settings.external') }}</template>
                </p>
              </div>
              <div class="flex flex-wrap gap-2">
                <BaseButton variant="secondary" size="sm" :loading="busy === `sync:${provider.name}`" @click="syncProvider(provider)">
                  {{ t('platform.analytics.settings.sync') }}
                </BaseButton>
              </div>
            </div>

            <div class="mt-4 max-w-xs">
              <BaseSwitch
                v-model="providerDrafts[provider.name]!.enabled"
                :label="t('platform.analytics.shared.enabled')"
              />
            </div>

            <div v-if="(providerFields[provider.name] ?? []).length" class="mt-4 grid gap-3 sm:grid-cols-2">
              <label v-for="field in providerFields[provider.name]" :key="field" class="space-y-1.5">
                <span class="block text-sm font-medium text-ink">{{ tDynamic('platform.analytics.configField', field) }}</span>
                <input v-model="providerDrafts[provider.name]!.config[field]" type="text" class="input-control" />
              </label>
            </div>

            <div v-if="provider.metrics_note" class="mt-4">
              <AnalyticsDefinitionNote :text="provider.metrics_note" />
            </div>
            <div class="mt-4 flex justify-end">
              <BaseButton :loading="busy === `provider:${provider.name}`" :icon="Save" @click="saveProvider(provider)">
                {{ t('platform.analytics.settings.save') }}
              </BaseButton>
            </div>
          </div>
        </div>
      </AnalyticsPanel>
    </template>
  </div>
</template>
