<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BookOpen, ChevronRight, ExternalLink, RefreshCw, Search } from '@/components/icons'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { fetchConnectCatalogue } from '@/services/connectService'
import { availabilityTone, localized } from '@/utils/connect'
import type { ConnectCatalogue, ConnectProvider } from '@/types/connect'

/**
 * Browsable index of setup guides for every integration Dukavo can connect.
 *
 * Guide content comes from the provider's published Help Center article and
 * authored/published setup steps. When no article or steps are authored yet,
 * the provider detail page shows a generated outline from verified metadata —
 * never invented instructions.
 */
const { t, locale } = useI18n()

const loading = ref(true)
const loadError = ref<string | null>(null)
const catalogue = ref<ConnectCatalogue | null>(null)
const search = ref('')

const arabic = computed(() => locale.value === 'ar')

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    catalogue.value = await fetchConnectCatalogue()
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

const providers = computed<ConnectProvider[]>(() => catalogue.value?.providers ?? [])

const filtered = computed<ConnectProvider[]>(() => {
  const term = search.value.trim().toLowerCase()

  return providers.value.filter((provider) => {
    if (term === '') {
      return true
    }

    const haystack = [
      provider.name,
      provider.name_ar,
      provider.summary,
      provider.summary_ar,
      provider.category_label,
      provider.category_label_ar,
    ]
      .join(' ')
      .toLowerCase()

    return haystack.includes(term)
  })
})

function name(provider: ConnectProvider): string {
  return localized(provider.name, provider.name_ar, arabic.value)
}

function summary(provider: ConnectProvider): string {
  return localized(provider.summary, provider.summary_ar, arabic.value)
}

function category(provider: ConnectProvider): string {
  return localized(provider.category_label, provider.category_label_ar, arabic.value)
}

function availabilityLabel(provider: ConnectProvider): string {
  return localized(provider.availability_label, provider.availability_label_ar, arabic.value)
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('connect.guides.title')" :description="t('connect.guides.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-10" />
      <BaseSkeleton v-for="index in 5" :key="index" block height="h-24" />
    </div>

    <template v-else>
      <div class="mt-4 w-full sm:max-w-xs">
        <BaseInput
          v-model="search"
          type="search"
          :placeholder="t('connect.searchPlaceholder')"
          :aria-label="t('connect.searchPlaceholder')"
        >
          <template #prefix>
            <Search class="size-4" aria-hidden="true" />
          </template>
        </BaseInput>
      </div>

      <div v-if="filtered.length === 0" class="mt-4 surface">
        <BaseEmptyState
          :icon="BookOpen"
          :title="t('connect.guides.noResults')"
          :description="t('connect.guides.noResultsBody')"
        >
          <template #action>
            <BaseButton variant="secondary" @click="search = ''">
              {{ t('connect.clearFilters') }}
            </BaseButton>
          </template>
        </BaseEmptyState>
      </div>

      <ul v-else class="mt-4 space-y-3">
        <li v-for="provider in filtered" :key="provider.key">
          <article class="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-h4 font-semibold text-ink">{{ name(provider) }}</h2>
                <BaseBadge :tone="availabilityTone(provider.availability)" size="sm">
                  {{ availabilityLabel(provider) }}
                </BaseBadge>
                <BaseBadge v-if="provider.guide_available" tone="success" size="sm">
                  {{ t('connect.guides.authored') }}
                </BaseBadge>
              </div>
              <p class="mt-0.5 text-caption text-subtle">{{ category(provider) }}</p>
              <p class="mt-2 text-sm text-muted">{{ summary(provider) }}</p>
              <p class="mt-2 text-caption text-subtle">
                {{ t('connect.guideSteps') }}: {{ provider.step_count }}
                <template v-if="provider.estimated_minutes">
                  · {{ t('connect.estimatedMinutes', { minutes: provider.estimated_minutes }) }}
                </template>
              </p>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-2">
              <a
                v-if="provider.docs_url"
                :href="provider.docs_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink shadow-xs hover:bg-surface-2"
              >
                <ExternalLink class="size-4" aria-hidden="true" />
                {{ t('connect.guide.docs') }}
              </a>
              <BaseButton
                variant="secondary"
                size="sm"
                :icon="ChevronRight"
                :to="{ name: 'connect.providers.show', params: { provider: provider.key }, query: { tab: 'guide' } }"
              >
                {{ t('connect.guides.openGuide') }}
              </BaseButton>
            </div>
          </article>
        </li>
      </ul>
    </template>
  </div>
</template>
