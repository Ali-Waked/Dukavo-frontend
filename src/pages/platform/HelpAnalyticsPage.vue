<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Eye, HelpCircle, RefreshCw, Search, ThumbsDown } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  fetchHelpAnalyticsHelpfulness,
  fetchHelpAnalyticsSearches,
} from '@/services/platformHelpService'
import type { HelpHelpfulnessAnalytics, HelpSearchAnalytics } from '@/types/help'

/**
 * Help Center analytics.
 *
 * What readers search for, what they cannot find, and how they answer the
 * "was this helpful?" question. Every figure is a real aggregate the backend
 * computed from the search logs and feedback tables — an empty result here
 * means nobody searched or voted yet, and the page says that instead of
 * inventing a sparkline.
 */

const { t } = useI18n()
const toast = useToast()

const days = ref('30')

const searches = ref<HelpSearchAnalytics | null>(null)
const helpfulness = ref<HelpHelpfulnessAnalytics | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const windowOptions = computed(() => [
  { value: '7', label: t('helpCenter.window7') },
  { value: '30', label: t('helpCenter.window30') },
  { value: '90', label: t('helpCenter.window90') },
])

const searchColumns = computed<TableColumn[]>(() => [
  { key: 'term', label: t('helpCenter.searchTerm') },
  { key: 'searches', label: t('helpCenter.searchCount'), align: 'end' },
  { key: 'results', label: t('helpCenter.searchResults'), align: 'end' },
])

const helpfulnessColumns = computed<TableColumn[]>(() => [
  { key: 'title', label: t('helpCenter.articlesField') },
  { key: 'views', label: t('helpCenter.viewsField'), align: 'end' },
  { key: 'votes', label: t('helpCenter.votesField'), align: 'end' },
  { key: 'ratio', label: t('helpCenter.helpfulnessField'), align: 'end' },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const [searchResult, helpfulnessResult] = await Promise.all([
      fetchHelpAnalyticsSearches({ days: Number(days.value) }),
      fetchHelpAnalyticsHelpfulness({ limit: 10 }),
    ])
    searches.value = searchResult
    helpfulness.value = helpfulnessResult
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

watch(days, () => void load())

onMounted(load)

/** Average matching articles per search, from the two real aggregates. */
function averageResults(total: number, count: number): number {
  return count === 0 ? 0 : Math.round(total / count)
}

function ratioCell(row: { helpfulness: number | null }): string {
  return row.helpfulness === null ? '—' : `${Math.round(row.helpfulness * 100)}%`
}

function voteSummary(row: { helpful_count: number; unhelpful_count: number }): string {
  return t('helpCenter.voteSummary', {
    helpful: row.helpful_count,
    unhelpful: row.unhelpful_count,
  })
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('helpCenter.analyticsTitle')" :description="t('helpCenter.analyticsSubtitle')">
      <template #actions>
        <BaseSelect
          :model-value="days"
          class="w-40"
          :options="windowOptions"
          @update:model-value="days = String($event)"
        />
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <!-- Popular searches -->
    <div class="surface overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.popularSearchesTitle') }}</h2>
          <p class="mt-1 text-small text-muted">
            {{ t('helpCenter.popularSearchesBody', { days: searches?.days ?? Number(days) }) }}
          </p>
        </div>
        <Search class="size-5 text-subtle" aria-hidden="true" />
      </div>

      <BaseSkeleton v-if="loading" class="m-5 h-16 w-full" />

      <BaseTable v-else :columns="searchColumns" :rows="searches?.popular ?? []">
        <tr v-for="row in searches?.popular ?? []" :key="row.term">
          <td class="px-4 py-3 font-medium text-ink">
            {{ row.term }}
          </td>
          <td class="px-4 py-3 text-muted tabular-nums">
            {{ row.searches }}
          </td>
          <td class="px-4 py-3 text-muted tabular-nums">
            {{ averageResults(row.results, row.searches) }}
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            :title="t('helpCenter.noSearchesTitle')"
            :description="t('helpCenter.noSearchesBody')"
          />
        </template>
      </BaseTable>
    </div>

    <!-- Zero-result searches -->
    <div class="surface overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.zeroResultsTitle') }}</h2>
          <p class="mt-1 text-small text-muted">{{ t('helpCenter.zeroResultsBody') }}</p>
        </div>
        <ThumbsDown class="size-5 text-subtle" aria-hidden="true" />
      </div>

      <BaseSkeleton v-if="loading" class="m-5 h-16 w-full" />

      <BaseEmptyState
        v-else-if="!searches || searches.zero_results.length === 0"
        :icon="HelpCircle"
        :title="t('helpCenter.noZeroResultsTitle')"
        :description="t('helpCenter.noZeroResultsBody')"
        class="m-4"
      />

      <ul v-else class="divide-y divide-line">
        <li
          v-for="row in searches.zero_results"
          :key="row.term"
          class="flex items-center justify-between gap-3 px-5 py-3 text-sm"
        >
          <span class="font-medium text-ink">{{ row.term }}</span>
          <span class="text-small text-muted tabular-nums">
            {{ t('helpCenter.searchCountShort', { count: row.searches }) }}
          </span>
        </li>
      </ul>
    </div>

    <!-- Most read -->
    <div class="surface overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.mostReadTitle') }}</h2>
          <p class="mt-1 text-small text-muted">{{ t('helpCenter.mostReadBody') }}</p>
        </div>
        <Eye class="size-5 text-subtle" aria-hidden="true" />
      </div>

      <BaseSkeleton v-if="loading" class="m-5 h-16 w-full" />

      <BaseTable v-else :columns="helpfulnessColumns" :rows="helpfulness?.most_read ?? []">
        <tr v-for="row in helpfulness?.most_read ?? []" :key="row.id">
          <td class="max-w-md px-4 py-3">
            <router-link
              :to="`/help-center/articles/${row.id}/edit`"
              class="font-medium text-ink transition hover:text-brand-ink"
            >
              <span class="line-clamp-1">{{ row.title }}</span>
            </router-link>
            <span v-if="row.category" class="text-small text-muted">{{ row.category }}</span>
          </td>
          <td class="px-4 py-3 text-muted tabular-nums">
            {{ row.view_count }}
          </td>
          <td class="px-4 py-3 text-small text-muted">
            {{ voteSummary(row) }}
          </td>
          <td class="px-4 py-3 font-medium text-ink tabular-nums">
            {{ ratioCell(row) }}
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState :title="t('helpCenter.noReadsTitle')" :description="t('helpCenter.noReadsBody')" />
        </template>
      </BaseTable>
    </div>

    <!-- Least helpful -->
    <div class="surface overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.leastHelpfulTitle') }}</h2>
          <p class="mt-1 text-small text-muted">{{ t('helpCenter.leastHelpfulBody') }}</p>
        </div>
        <ThumbsDown class="size-5 text-subtle" aria-hidden="true" />
      </div>

      <BaseSkeleton v-if="loading" class="m-5 h-16 w-full" />

      <BaseTable v-else :columns="helpfulnessColumns" :rows="helpfulness?.least_helpful ?? []">
        <tr v-for="row in helpfulness?.least_helpful ?? []" :key="row.id">
          <td class="max-w-md px-4 py-3">
            <router-link
              :to="`/help-center/articles/${row.id}/edit`"
              class="font-medium text-ink transition hover:text-brand-ink"
            >
              <span class="line-clamp-1">{{ row.title }}</span>
            </router-link>
            <span v-if="row.category" class="text-small text-muted">{{ row.category }}</span>
          </td>
          <td class="px-4 py-3 text-muted tabular-nums">
            {{ row.view_count }}
          </td>
          <td class="px-4 py-3 text-small text-muted">
            {{ voteSummary(row) }}
          </td>
          <td class="px-4 py-3 font-medium text-danger-ink tabular-nums">
            {{ ratioCell(row) }}
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState :title="t('helpCenter.noLeastHelpfulTitle')" :description="t('helpCenter.noLeastHelpfulBody')" />
        </template>
      </BaseTable>
    </div>
  </div>
</template>
