<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Database, Lock, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { fetchPlatformSystem, fetchSettingsSection } from '@/services/settingsService'
import type { PlatformSetting, PlatformSystemSummary } from '@/types/settings'

/**
 * Infrastructure posture, read-only by design.
 *
 * These values come from the deployment environment: application key, database
 * credentials, cache, queue and session drivers. They are shown so an operator
 * can confirm what the running process actually uses, never so it can be
 * changed from the browser. A secret renders as configured-or-not, with no
 * value and no fingerprint.
 */

const { t, locale } = useI18n()

const system = ref<PlatformSystemSummary | null>(null)
const settings = ref<PlatformSetting[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)

const isArabic = computed(() => locale.value === 'ar')

const summary = computed(() => {
  if (!system.value) return []

  return [
    { key: 'environment', label: t('platformSettings.infrastructure.environment'), value: system.value.environment },
    { key: 'php', label: t('platformSettings.infrastructure.php'), value: system.value.php_version },
    { key: 'laravel', label: t('platformSettings.infrastructure.laravel'), value: system.value.laravel_version },
    { key: 'timezone', label: t('platformSettings.infrastructure.timezone'), value: system.value.timezone },
    { key: 'database', label: t('platformSettings.infrastructure.database'), value: system.value.database },
    { key: 'cache', label: t('platformSettings.infrastructure.cache'), value: system.value.cache },
    { key: 'queue', label: t('platformSettings.infrastructure.queue'), value: system.value.queue },
    { key: 'session', label: t('platformSettings.infrastructure.session'), value: system.value.session },
    { key: 'mailer', label: t('platformSettings.infrastructure.mailer'), value: system.value.mailer },
    { key: 'filesystem', label: t('platformSettings.infrastructure.filesystem'), value: system.value.filesystem },
  ]
})

function label(setting: PlatformSetting): string {
  return isArabic.value ? setting.label_ar || setting.label : setting.label
}

function description(setting: PlatformSetting): string {
  return isArabic.value ? setting.description_ar || setting.description : setting.description
}

function displayValue(setting: PlatformSetting): string {
  if (setting.is_secret) {
    return setting.configured ? t('platformSettings.secretConfigured') : t('platformSettings.secretMissing')
  }

  const value = setting.value

  if (value === null || value === undefined || value === '') {
    return t('common.none')
  }

  if (typeof value === 'boolean') {
    return value ? t('common.yes') : t('common.no')
  }

  return String(value)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [systemResult, section] = await Promise.all([
      fetchPlatformSystem(),
      fetchSettingsSection('infrastructure'),
    ])

    system.value = systemResult
    settings.value = section.category.settings
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platformSettings.sections.infrastructure')"
      :description="t('platformSettings.section.infrastructure.description')"
    >
      <template #actions>
        <BaseButton variant="ghost" :disabled="loading" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert tone="info" :title="t('platformSettings.infrastructure.readOnlyTitle')">
      {{ t('platformSettings.infrastructure.readOnlyBody') }}
    </BaseAlert>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="index in 4" :key="index" class="space-y-3">
        <BaseSkeleton block height="h-4" class="w-32" />
        <BaseSkeleton block height="h-3" class="w-48" />
      </BaseCard>
    </div>

    <template v-else>
      <BaseCard>
        <template #header>
          <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
            <Database class="size-4 text-muted" aria-hidden="true" />
            {{ t('platformSettings.infrastructure.runtimeTitle') }}
          </h2>
        </template>
        <dl class="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          <div v-for="row in summary" :key="row.key" class="flex items-center justify-between gap-4 border-b border-line pb-2">
            <dt class="text-small text-muted">{{ row.label }}</dt>
            <dd class="font-mono text-small text-ink">{{ row.value || '—' }}</dd>
          </div>
        </dl>
      </BaseCard>

      <BaseCard flush>
        <template #header>
          <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
            <Lock class="size-4 text-muted" aria-hidden="true" />
            {{ t('platformSettings.infrastructure.variablesTitle') }}
          </h2>
        </template>

        <ul class="divide-y divide-line">
          <li
            v-for="setting in settings"
            :key="setting.key"
            class="grid gap-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] sm:items-center"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-sm font-semibold text-ink">{{ label(setting) }}</h3>
                <BaseBadge v-if="setting.is_secret" tone="neutral" size="sm">
                  <Lock class="size-3" aria-hidden="true" />
                  {{ t('platformSettings.infrastructure.secretBadge') }}
                </BaseBadge>
              </div>
              <p class="mt-1 text-small text-muted">{{ description(setting) }}</p>
              <p v-if="setting.env_key" class="mt-1 font-mono text-caption text-subtle">{{ setting.env_key }}</p>
            </div>

            <div class="text-start sm:text-end">
              <BaseBadge :tone="setting.configured ? 'success' : 'warning'" size="sm" dot>
                {{ displayValue(setting) }}
              </BaseBadge>
            </div>
          </li>
        </ul>
      </BaseCard>
    </template>
  </div>
</template>
