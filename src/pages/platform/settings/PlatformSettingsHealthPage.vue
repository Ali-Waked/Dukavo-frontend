<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Activity, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { useSettingsStore } from '@/stores/settingsStore'
import { checkIntegrationHealth, fetchIntegrationHealth } from '@/services/settingsService'
import type { IntegrationHealth } from '@/types/settings'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { formatDateTime } from '@/utils/format'

/**
 * Integration health.
 *
 * Opening this page never calls a provider: it shows the last recorded probe,
 * and "not tested" is a real answer. Only an explicit check spends a network
 * request or provider budget, which is why the action is separate from the
 * read and gated by its own permission.
 */

const { t, locale } = useI18n()
const toast = useToast()
const store = useSettingsStore()

const integrations = ref<IntegrationHealth[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const testing = ref<string | null>(null)

const isArabic = computed(() => locale.value === 'ar')
const canTest = computed(() => store.permissions.test)

const toneFor = (health: IntegrationHealth): BadgeTone => health.tone as BadgeTone

function label(health: IntegrationHealth): string {
  return isArabic.value ? health.label_ar || health.label : health.label
}

function stateLabel(health: IntegrationHealth): string {
  return t(`platformSettings.health.state.${health.state}`)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    integrations.value = await fetchIntegrationHealth()
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

async function check(health: IntegrationHealth): Promise<void> {
  if (testing.value !== null || !canTest.value) return

  testing.value = health.key

  try {
    const result = await checkIntegrationHealth(health.key)
    integrations.value = integrations.value.map((entry) => (entry.key === result.key ? result : entry))
    toast.success(t('platformSettings.health.checkedToast', { name: label(health) }))
  } catch (caught) {
    toast.error(caught instanceof ApiError && caught.message ? caught.message : t('error.title'))
  } finally {
    testing.value = null
  }
}

function metadataPairs(health: IntegrationHealth): Array<[string, string]> {
  if (!health.metadata) return []

  return Object.entries(health.metadata)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .map(([key, value]) => [key.replace(/_/g, ' '), String(value)])
}

onMounted(() => {
  void store.load()
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platformSettings.sections.health')"
      :description="t('platformSettings.section.health.description')"
    >
      <template #actions>
        <BaseButton variant="ghost" :disabled="loading" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" :title="t('platformSettings.health.readTitle')">
      {{ t('platformSettings.health.readBody') }}
    </BaseAlert>

    <div v-if="loading" class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="index in 6" :key="index" class="space-y-3">
        <BaseSkeleton block height="h-5" class="w-40" />
        <BaseSkeleton block height="h-3" class="w-full" />
        <BaseSkeleton block height="h-8" class="w-32" />
      </BaseCard>
    </div>

    <div v-else class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="health in integrations" :key="health.key" class="flex flex-col">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="flex items-center gap-2 text-body font-semibold text-ink">
              <Activity class="size-4 text-muted" aria-hidden="true" />
              {{ label(health) }}
            </h2>
            <p class="mt-0.5 font-mono text-caption text-subtle">{{ health.key }}</p>
          </div>
          <BaseBadge :tone="toneFor(health)" size="sm" dot>{{ stateLabel(health) }}</BaseBadge>
        </div>

        <p v-if="health.summary" class="mt-3 text-small text-muted">{{ health.summary }}</p>
        <p v-else class="mt-3 text-small text-subtle">{{ t('platformSettings.health.noResult') }}</p>

        <dl v-if="metadataPairs(health).length > 0" class="mt-3 grid gap-1 text-caption">
          <div v-for="[key, value] in metadataPairs(health)" :key="key" class="flex justify-between gap-3">
            <dt class="text-subtle capitalize">{{ key }}</dt>
            <dd class="truncate text-muted">{{ value }}</dd>
          </div>
        </dl>

        <div class="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
          <div class="text-caption text-subtle">
            <p v-if="health.checked_at">
              {{ t('platformSettings.health.checkedAt', { when: formatDateTime(health.checked_at) }) }}
            </p>
            <p v-else>{{ t('platformSettings.health.neverChecked') }}</p>
          </div>

          <BaseButton
            v-if="canTest"
            size="sm"
            variant="secondary"
            :loading="testing === health.key"
            :disabled="testing !== null"
            @click="check(health)"
          >
            <RefreshCw class="size-4" aria-hidden="true" />
            {{ t('platformSettings.health.test') }}
          </BaseButton>
        </div>
      </BaseCard>
    </div>

    <BaseAlert v-if="!loading && integrations.length === 0" tone="info">
      {{ t('platformSettings.health.empty') }}
    </BaseAlert>
  </div>
</template>
