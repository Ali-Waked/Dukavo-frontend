<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Activity, RefreshCw, Send } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { useSettingsStore } from '@/stores/settingsStore'
import {
  checkIntegrationHealth,
  fetchIntegrationHealth,
  testFirebaseNotification,
} from '@/services/settingsService'
import type { IntegrationHealth } from '@/types/settings'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { formatDateTime } from '@/utils/format'

/**
 * Live diagnostics for one integration, embedded in its settings section.
 *
 * The panel never probes on mount: it reads the last recorded check, and a
 * button runs a real request against the provider. That split matters because
 * a probe costs a network round trip (and, for Firebase, an OAuth exchange), so
 * opening a settings page must not spend it silently.
 *
 * For Firebase an operator can additionally send a real FCM message. Without a
 * target it degrades to a credential verification and says so, instead of
 * reporting a delivery that never happened.
 */

const props = defineProps<{ integration: 'push' | 'realtime'; allowDeliveryTest?: boolean }>()

const { t, locale } = useI18n()
const toast = useToast()
const store = useSettingsStore()

const health = ref<IntegrationHealth | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const checking = ref(false)
const sending = ref(false)

const target = ref<'device' | 'token'>('device')
const deviceId = ref('')
const token = ref('')
const title = ref('')
const body = ref('')

const canTest = computed(() => store.permissions.test)
const isArabic = computed(() => locale.value === 'ar')
const tone = computed<BadgeTone>(() => (health.value?.tone ?? 'neutral') as BadgeTone)

function label(entry: IntegrationHealth): string {
  return isArabic.value ? entry.label_ar || entry.label : entry.label
}

function stateLabel(): string {
  return health.value ? t(`platformSettings.health.state.${health.value.state}`) : ''
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const integrations = await fetchIntegrationHealth()
    health.value = integrations.find((entry) => entry.key === props.integration) ?? null
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

async function check(): Promise<void> {
  if (checking.value || !canTest.value) return

  checking.value = true

  try {
    health.value = await checkIntegrationHealth(props.integration)
    toast.success(t('platformSettings.diagnostics.checked'))
  } catch (caught) {
    toast.error(caught instanceof ApiError && caught.message ? caught.message : t('error.title'))
  } finally {
    checking.value = false
  }
}

async function sendTest(): Promise<void> {
  if (sending.value || !canTest.value) return

  sending.value = true

  try {
    const result = await testFirebaseNotification({
      ...(target.value === 'device' && deviceId.value !== ''
        ? { device_id: Number(deviceId.value) }
        : {}),
      ...(target.value === 'token' && token.value !== '' ? { token: token.value } : {}),
      ...(title.value !== '' ? { title: title.value } : {}),
      ...(body.value !== '' ? { body: body.value } : {}),
    })

    health.value = result.integration

    if (result.sent) {
      toast.success(t('platformSettings.diagnostics.sent'))
    } else {
      toast.info(t('platformSettings.diagnostics.verifiedOnly'))
    }
  } catch (caught) {
    toast.error(caught instanceof ApiError && caught.message ? caught.message : t('error.title'))
  } finally {
    sending.value = false
  }
}

function metadataPairs(): Array<[string, string]> {
  if (!health.value?.metadata) return []

  return Object.entries(health.value.metadata)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .map(([key, value]) => [key.replace(/_/g, ' '), String(value)])
}

onMounted(() => {
  void store.load()
  void load()
})
</script>

<template>
  <BaseCard>
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 class="flex items-center gap-2 text-body font-semibold text-ink">
          <Activity class="size-4 text-muted" aria-hidden="true" />
          {{ t('platformSettings.diagnostics.title') }}
        </h2>
        <p class="mt-0.5 text-caption text-muted">
          {{ t(`platformSettings.diagnostics.${props.integration}.body`) }}
        </p>
      </div>
      <BaseBadge v-if="health" :tone="tone" size="sm" dot>{{ stateLabel() }}</BaseBadge>
    </div>

    <BaseAlert v-if="loadError" class="mt-4" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-2">
      <BaseSkeleton block height="h-4" class="w-2/3" />
      <BaseSkeleton block height="h-4" class="w-1/2" />
      <BaseSkeleton block height="h-9" class="w-32" />
    </div>

    <template v-else>
      <p v-if="health?.summary" class="mt-4 text-small text-muted">{{ health.summary }}</p>
      <p v-else class="mt-4 text-small text-subtle">{{ t('platformSettings.health.noResult') }}</p>

      <dl v-if="metadataPairs().length > 0" class="mt-3 grid gap-1 text-caption sm:grid-cols-2">
        <div v-for="[key, value] in metadataPairs()" :key="key" class="flex justify-between gap-3">
          <dt class="text-subtle capitalize">{{ key }}</dt>
          <dd class="truncate text-muted">{{ value }}</dd>
        </div>
      </dl>

      <div class="mt-4 flex flex-wrap items-end justify-between gap-3">
        <p class="text-caption text-subtle">
          <template v-if="health?.checked_at">
            {{ t('platformSettings.health.checkedAt', { when: formatDateTime(health.checked_at) }) }}
          </template>
          <template v-else>{{ t('platformSettings.health.neverChecked') }}</template>
        </p>

        <BaseButton
          v-if="canTest"
          size="sm"
          variant="secondary"
          :loading="checking"
          :disabled="checking || sending"
          @click="check"
        >
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('platformSettings.health.test') }}
        </BaseButton>
      </div>

      <div
        v-if="props.integration === 'push' && props.allowDeliveryTest && canTest"
        class="mt-5 border-t border-line pt-5"
      >
        <h3 class="text-sm font-semibold text-ink">
          {{ t('platformSettings.diagnostics.deliveryTitle') }}
        </h3>
        <p class="mt-1 text-caption text-muted">
          {{ t('platformSettings.diagnostics.deliveryBody') }}
        </p>

        <div class="mt-3 flex flex-wrap gap-2">
          <BaseButton
            v-for="option in (['device', 'token'] as const)"
            :key="option"
            size="sm"
            :variant="target === option ? 'primary' : 'secondary'"
            @click="target = option"
          >
            {{ t(`platformSettings.diagnostics.target.${option}`) }}
          </BaseButton>
        </div>

        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <BaseInput
            v-if="target === 'device'"
            v-model="deviceId"
            type="number"
            min="1"
            :label="t('platformSettings.diagnostics.deviceId')"
            :hint="t('platformSettings.diagnostics.deviceIdHint')"
          />
          <BaseInput
            v-else
            v-model="token"
            :label="t('platformSettings.diagnostics.token')"
            :hint="t('platformSettings.diagnostics.tokenHint')"
          />
          <BaseInput v-model="title" :label="t('platformSettings.diagnostics.testTitle')" />
          <BaseInput v-model="body" :label="t('platformSettings.diagnostics.testBody')" />
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p class="text-caption text-subtle">
            {{ t('platformSettings.diagnostics.deliveryWarning') }}
          </p>
          <BaseButton size="sm" :loading="sending" :disabled="sending || checking" @click="sendTest">
            <Send class="size-4" aria-hidden="true" />
            {{ t('platformSettings.diagnostics.sendTest') }}
          </BaseButton>
        </div>
      </div>
    </template>
  </BaseCard>
</template>
