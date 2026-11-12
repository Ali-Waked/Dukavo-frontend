<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, Search, ToggleLeft } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { useSettingsStore } from '@/stores/settingsStore'
import { fetchFeatureFlags, toggleFeatureFlag } from '@/services/settingsService'
import type { PlatformFeatureFlag } from '@/types/settings'

/**
 * Platform availability flags.
 *
 * A switch here withdraws a capability for every merchant. It is not a plan or
 * an entitlement: enabling a flag grants nothing a permission and a
 * configuration do not already allow, and disabling one leaves data intact.
 */

const { t, locale, tDynamic } = useI18n()
const toast = useToast()
const store = useSettingsStore()

const flags = ref<PlatformFeatureFlag[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const search = ref('')
const busy = ref<string | null>(null)

const isArabic = computed(() => locale.value === 'ar')
const canManage = computed(() => store.permissions.features)

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (term === '') return flags.value

  return flags.value.filter((flag) => {
    const label = isArabic.value ? flag.label_ar || flag.label : flag.label
    const description = isArabic.value ? flag.description_ar || flag.description : flag.description

    return `${label} ${description} ${flag.key}`.toLowerCase().includes(term)
  })
})

const groups = computed(() => {
  const grouped = new Map<string, PlatformFeatureFlag[]>()

  for (const flag of filtered.value) {
    const list = grouped.get(flag.group) ?? []
    list.push(flag)
    grouped.set(flag.group, list)
  }

  return [...grouped.entries()].map(([group, items]) => ({ group, items }))
})

const enabledCount = computed(() => flags.value.filter((flag) => flag.enabled).length)

function label(flag: PlatformFeatureFlag): string {
  return isArabic.value ? flag.label_ar || flag.label : flag.label
}

function description(flag: PlatformFeatureFlag): string {
  return isArabic.value ? flag.description_ar || flag.description : flag.description
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    flags.value = await fetchFeatureFlags()
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

async function toggle(flag: PlatformFeatureFlag, enabled: boolean): Promise<void> {
  if (busy.value !== null || !canManage.value) return

  busy.value = flag.key

  try {
    flags.value = await toggleFeatureFlag(flag.key, enabled)
    toast.success(enabled ? t('platformSettings.features.enabledToast', { name: label(flag) }) : t('platformSettings.features.disabledToast', { name: label(flag) }))
  } catch (caught) {
    toast.error(caught instanceof ApiError && caught.message ? caught.message : t('error.title'))
  } finally {
    busy.value = null
  }
}

onMounted(() => {
  void store.load()
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platformSettings.sections.features')"
      :description="t('platformSettings.section.features.description')"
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

    <BaseAlert tone="info" :title="t('platformSettings.features.noteTitle')">
      {{ t('platformSettings.features.noteBody') }}
    </BaseAlert>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <BaseBadge tone="success" size="sm" dot>
          {{ t('platformSettings.features.enabledCount', { count: enabledCount }) }}
        </BaseBadge>
        <BaseBadge tone="neutral" size="sm">
          {{ t('platformSettings.features.totalCount', { count: flags.length }) }}
        </BaseBadge>
      </div>

      <div class="w-full sm:w-72">
        <BaseInput
          v-model="search"
          type="search"
          :placeholder="t('platformSettings.features.searchPlaceholder')"
          :aria-label="t('action.search')"
        >
          <template #prefix>
            <Search class="size-4" aria-hidden="true" />
          </template>
        </BaseInput>
      </div>
    </div>

    <div v-if="loading" class="surface divide-y divide-line">
      <div v-for="index in 6" :key="index" class="flex items-center justify-between gap-6 p-5">
        <div class="space-y-2">
          <BaseSkeleton block height="h-4" class="w-44" />
          <BaseSkeleton block height="h-3" class="w-72" />
        </div>
        <BaseSkeleton block height="h-6" class="w-11" />
      </div>
    </div>

    <template v-else>
      <BaseCard v-for="group in groups" :key="group.group" flush>
        <template #header>
          <h2 class="text-sm font-semibold tracking-wide text-ink uppercase">
            {{ tDynamic('platformSettings.featureGroup', group.group) }}
          </h2>
        </template>

        <div class="divide-y divide-line px-5">
          <div
            v-for="flag in group.items"
            :key="flag.key"
            class="flex items-start justify-between gap-6 py-5"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-sm font-semibold text-ink">{{ label(flag) }}</h3>
                <BaseBadge :tone="flag.enabled ? 'success' : 'neutral'" size="sm" dot>
                  {{ flag.enabled ? t('platformSettings.features.on') : t('platformSettings.features.off') }}
                </BaseBadge>
                <BaseBadge v-if="flag.source === 'database'" tone="brand" size="sm">
                  {{ t('platformSettings.source.database') }}
                </BaseBadge>
              </div>
              <p class="mt-1.5 max-w-prose text-small text-muted">{{ description(flag) }}</p>
              <p class="mt-1 font-mono text-caption text-subtle">{{ flag.key }}</p>
            </div>

            <BaseSwitch
              :model-value="flag.enabled"
              :disabled="!canManage || busy !== null"
              :aria-label="label(flag)"
              @update:model-value="(value) => toggle(flag, value)"
            />
          </div>
        </div>
      </BaseCard>

      <BaseCard v-if="groups.length === 0">
        <div class="flex flex-col items-center gap-2 py-8 text-center">
          <ToggleLeft class="size-8 text-subtle" aria-hidden="true" />
          <p class="text-sm font-medium text-ink">{{ t('platformSettings.features.emptyTitle') }}</p>
          <p class="text-small text-muted">{{ t('platformSettings.features.emptyBody') }}</p>
        </div>
      </BaseCard>
    </template>
  </div>
</template>
