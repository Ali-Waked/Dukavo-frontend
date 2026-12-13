<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CheckCircle2, KeyRound, MailCheck, RefreshCw, ShieldCheck, XCircle } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { useSettingsStore } from '@/stores/settingsStore'
import { fetchAuthenticationOverview, testAuthenticationProvider } from '@/services/settingsService'
import type { AuthenticationOverview, AuthenticationTestResult } from '@/types/settings'

/**
 * Operational context for the Authentication & Security settings.
 *
 * The editable values are ordinary Security fields rendered by the section
 * page; this panel explains what an operator cannot infer from a form: the
 * exact callback URL to register with Google, whether each credential exists,
 * and which email provider will deliver verification mail. Testing is explicit
 * because it performs a real request to Google.
 */

const { t } = useI18n()
const toast = useToast()
const store = useSettingsStore()

const overview = ref<AuthenticationOverview | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const testing = ref(false)
const result = ref<AuthenticationTestResult | null>(null)

const canTest = computed(() => store.permissions.test)

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    overview.value = await fetchAuthenticationOverview()
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : t('platformSettings.authentication.unavailable')
  } finally {
    loading.value = false
  }
}

async function test(): Promise<void> {
  if (testing.value) return

  testing.value = true
  result.value = null

  try {
    result.value = await testAuthenticationProvider()
    if (result.value.credentials_accepted === true) {
      toast.success(t('platformSettings.authentication.accepted'))
    }
  } catch (caught) {
    toast.error(
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : t('platformSettings.authentication.testFailed'),
    )
  } finally {
    testing.value = false
  }
}

function tone(value: boolean | null): 'success' | 'danger' | 'neutral' {
  if (value === true) return 'success'
  if (value === false) return 'danger'
  return 'neutral'
}

onMounted(() => void load())
</script>

<template>
  <BaseCard>
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 class="flex items-center gap-2 text-body font-semibold text-ink">
          <ShieldCheck class="size-4 text-muted" aria-hidden="true" />
          {{ t('platformSettings.authentication.title') }}
        </h2>
        <p class="mt-0.5 text-caption text-muted">
          {{ t('platformSettings.authentication.body') }}
        </p>
      </div>
      <BaseButton
        v-if="canTest"
        size="sm"
        variant="secondary"
        :loading="testing"
        :disabled="testing || loading"
        @click="test"
      >
        <RefreshCw class="size-4" aria-hidden="true" />
        {{ t('platformSettings.authentication.test') }}
      </BaseButton>
    </div>

    <BaseAlert v-if="loadError" class="mt-4" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-2">
      <BaseSkeleton block height="h-4" class="w-2/3" />
      <BaseSkeleton block height="h-4" class="w-1/2" />
    </div>

    <template v-else-if="overview">
      <div class="mt-5 rounded-xl border border-line bg-surface-2 p-4">
        <div class="flex items-center justify-between gap-3">
          <h3 class="flex items-center gap-2 text-sm font-semibold text-ink">
            <KeyRound class="size-4 text-muted" aria-hidden="true" />
            {{ t('platformSettings.authentication.googleTitle') }}
          </h3>
          <BaseBadge :tone="overview.google.enabled ? 'success' : 'neutral'" size="sm" dot>
            {{ overview.google.enabled ? t('platformSettings.authentication.enabled') : t('platformSettings.authentication.disabled') }}
          </BaseBadge>
        </div>

        <dl class="mt-3 grid gap-2 text-caption sm:grid-cols-2">
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.webClient') }}</dt>
            <dd class="truncate text-muted">{{ overview.google.client_id_configured ? overview.google.client_id : t('platformSettings.authentication.notSet') }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.clientSecret') }}</dt>
            <dd class="text-muted">{{ overview.google.client_secret_configured ? t('platformSettings.authentication.configured') : t('platformSettings.authentication.notSet') }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.androidClient') }}</dt>
            <dd class="text-muted">{{ overview.google.android_client_id_configured ? t('platformSettings.authentication.configured') : t('platformSettings.authentication.notSet') }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.iosClient') }}</dt>
            <dd class="text-muted">{{ overview.google.ios_client_id_configured ? t('platformSettings.authentication.configured') : t('platformSettings.authentication.notSet') }}</dd>
          </div>
        </dl>

        <div class="mt-3">
          <p class="text-caption text-subtle">{{ t('platformSettings.authentication.callback') }}</p>
          <code class="mt-1 block break-all rounded-lg bg-surface px-3 py-2 text-caption text-ink" dir="ltr">
            {{ overview.google.redirect_uri }}
          </code>
        </div>

        <BaseAlert
          v-if="result"
          class="mt-4"
          :tone="result.credentials_accepted === true ? 'success' : result.credentials_accepted === false ? 'danger' : 'warning'"
          :title="t('platformSettings.authentication.testResult')"
        >
          {{ result.message }}
        </BaseAlert>
      </div>

      <div class="mt-4 rounded-xl border border-line bg-surface-2 p-4">
        <div class="flex items-center justify-between gap-3">
          <h3 class="flex items-center gap-2 text-sm font-semibold text-ink">
            <MailCheck class="size-4 text-muted" aria-hidden="true" />
            {{ t('platformSettings.authentication.emailTitle') }}
          </h3>
          <BaseBadge :tone="overview.email_verification.required ? 'success' : 'neutral'" size="sm" dot>
            {{ overview.email_verification.required ? t('platformSettings.authentication.required') : t('platformSettings.authentication.optional') }}
          </BaseBadge>
        </div>

        <dl class="mt-3 grid gap-2 text-caption sm:grid-cols-2">
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.codeLength') }}</dt>
            <dd class="text-muted">{{ overview.email_verification.length }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.codeTtl') }}</dt>
            <dd class="text-muted">{{ overview.email_verification.ttl_minutes }} min</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.resendCooldown') }}</dt>
            <dd class="text-muted">{{ overview.email_verification.resend_cooldown_seconds }}s</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-subtle">{{ t('platformSettings.authentication.maxAttempts') }}</dt>
            <dd class="text-muted">{{ overview.email_verification.max_attempts }}</dd>
          </div>
        </dl>

        <div class="mt-3 space-y-2">
          <p class="text-caption text-subtle">{{ t('platformSettings.authentication.deliveryProviders') }}</p>
          <p v-if="overview.email_providers.length === 0" class="text-caption text-muted">
            {{ t('platformSettings.authentication.noProviders') }}
          </p>
          <div
            v-for="provider in overview.email_providers"
            :key="provider.id"
            class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2 text-caption"
          >
            <span class="flex items-center gap-2 text-muted">
              <CheckCircle2 v-if="provider.configured" class="size-3.5 text-success-ink" aria-hidden="true" />
              <XCircle v-else class="size-3.5 text-danger-ink" aria-hidden="true" />
              {{ provider.name }} · {{ provider.driver }}
            </span>
            <span class="text-subtle">
              {{ provider.is_default ? t('platformSettings.authentication.defaultProvider') : provider.health ?? '' }}
            </span>
          </div>
        </div>
      </div>

      <p class="mt-3 text-caption text-subtle">
        {{ t('platformSettings.authentication.note') }}
      </p>
    </template>
  </BaseCard>
</template>
