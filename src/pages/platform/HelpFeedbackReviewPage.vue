<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { MoreHorizontal, RefreshCw, Search, Trash2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  deleteHelpFeedback,
  fetchHelpArticles,
  fetchHelpFeedback,
} from '@/services/platformHelpService'
import type { Paginated } from '@/types/api'
import type { HelpArticleListRecord, HelpFeedbackRecord } from '@/types/help'
import { formatDateTime } from '@/utils/format'

/**
 * The "was this helpful?" review list.
 *
 * Rows are immutable reader answers, newest first. The only mutation is
 * removing an abusive or accidental vote, which the server reconciles with
 * the article's counters in the same transaction. Readers who were signed in
 * show their account name; anonymous voters show nothing, because the salted
 * IP fingerprint exists only for deduplication and never leaves the server.
 */

const PER_PAGE = 15

const { t } = useI18n()
const toast = useToast()

const rows = ref<HelpFeedbackRecord[]>([])
const meta = ref<Paginated<HelpFeedbackRecord>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)

const articles = ref<HelpArticleListRecord[]>([])

const query = ref('')
const debouncedQuery = useDebounce(query, 300)
const verdictFilter = ref('')
const articleFilter = ref('')
const commentsOnly = ref(false)

const columns = computed<TableColumn[]>(() => [
  { key: 'article', label: t('helpCenter.feedbackArticle') },
  { key: 'verdict', label: t('helpCenter.feedbackVerdict'), width: '8rem' },
  { key: 'comment', label: t('helpCenter.feedbackComment') },
  { key: 'reader', label: t('helpCenter.feedbackReader'), width: '10rem' },
  { key: 'received', label: t('common.updatedAt') },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const verdictOptions = computed(() => [
  { value: '', label: t('filter.anyVerdict') },
  { value: 'true', label: t('helpCenter.feedbackHelpful') },
  { value: 'false', label: t('helpCenter.feedbackUnhelpful') },
])

const articleOptions = computed(() => [
  { value: '', label: t('filter.anyArticle') },
  ...articles.value.map((article) => ({ value: String(article.id), label: article.title })),
])

const hasFilters = computed(
  () =>
    query.value.trim() !== ''
    || verdictFilter.value !== ''
    || articleFilter.value !== ''
    || commentsOnly.value,
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/** Load a generous first page of articles for the filter dropdown. */
async function loadArticles(): Promise<void> {
  try {
    const result = await fetchHelpArticles({ page: 1, per_page: 100 })
    articles.value = result.data
  } catch {
    // The filter offers fewer choices; the feedback list still loads.
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await fetchHelpFeedback({
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedQuery.value || undefined,
      helpful: verdictFilter.value === '' ? undefined : verdictFilter.value === 'true',
      article: articleFilter.value === '' ? undefined : Number(articleFilter.value),
      has_comment: commentsOnly.value ? true : undefined,
    })
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

watch(debouncedQuery, () => {
  page.value = 1
  void load()
})

watch([verdictFilter, articleFilter, commentsOnly], () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

function clearFilters(): void {
  query.value = ''
  verdictFilter.value = ''
  articleFilter.value = ''
  commentsOnly.value = false
}

onMounted(() => {
  void loadArticles()
  void load()
})

/* ------------------------------------------------------------------ delete */

const pendingDelete = ref<HelpFeedbackRecord | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const feedback = pendingDelete.value
  if (!feedback) return

  deleting.value = true
  try {
    await deleteHelpFeedback(feedback.id)
    toast.success(t('helpCenter.feedbackDeleted'))
    pendingDelete.value = null
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('helpCenter.feedbackTitle')" :description="t('helpCenter.feedbackSubtitle')" />

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput
        v-model="query"
        class="min-w-56 flex-1"
        type="search"
        :label="t('filter.search')"
        :placeholder="t('helpCenter.feedbackSearchPlaceholder')"
      />
      <BaseSelect v-model="verdictFilter" class="w-44" :label="t('helpCenter.feedbackVerdict')" :options="verdictOptions" />
      <BaseSelect
        v-if="articles.length > 0"
        v-model="articleFilter"
        class="w-56"
        :label="t('helpCenter.feedbackArticle')"
        :options="articleOptions"
      />
      <BaseSwitch v-model="commentsOnly" :label="t('helpCenter.commentsOnly')" />
      <BaseButton v-if="hasFilters" variant="ghost" @click="clearFilters">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="feedback in rows" :key="feedback.id">
          <td class="max-w-xs px-4 py-3">
            <span v-if="feedback.article" class="line-clamp-2 block font-medium text-ink">
              {{ feedback.article.title }}
            </span>
            <span v-else class="text-subtle">—</span>
          </td>

          <td class="px-4 py-3">
            <BaseBadge :tone="feedback.helpful ? 'success' : 'neutral'" dot>
              {{ feedback.helpful ? t('helpCenter.feedbackHelpful') : t('helpCenter.feedbackUnhelpful') }}
            </BaseBadge>
          </td>

          <td class="max-w-sm px-4 py-3">
            <span v-if="feedback.comment" class="block text-small text-muted">
              {{ feedback.comment }}
            </span>
            <span v-else class="text-subtle">—</span>
          </td>

          <td class="px-4 py-3 text-muted">
            <span v-if="feedback.user" class="block">{{ feedback.user.name }}</span>
            <span v-else class="block text-subtle">{{ t('helpCenter.feedbackAnonymous') }}</span>
          </td>

          <td class="px-4 py-3 text-muted tabular-nums">
            {{ formatDateTime(feedback.created_at) }}
          </td>

          <td class="px-4 py-3">
            <div class="flex justify-end">
              <BaseDropdown align="end">
                <template #trigger>
                  <span class="btn-icon" role="button" :aria-label="t('action.moreActions')" :title="t('action.moreActions')">
                    <MoreHorizontal class="size-5" />
                  </span>
                </template>

                <template #default="{ close }">
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); pendingDelete = feedback"
                  >
                    <Trash2 class="size-4" />
                    {{ t('action.delete') }}
                  </button>
                </template>
              </BaseDropdown>
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            v-if="error && !loading"
            :title="t('state.loadFailed')"
            :description="t('state.loadFailedBody')"
          >
            <template #action>
              <BaseButton variant="secondary" :icon="RefreshCw" @click="load">
                {{ t('action.retry') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState v-else-if="rows.length === 0 && hasFilters" :title="t('common.noResults')">
            <template #action>
              <BaseButton variant="secondary" @click="clearFilters">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="rows.length === 0"
            :icon="Search"
            :title="t('helpCenter.feedbackEmptyTitle')"
            :description="t('helpCenter.feedbackEmptyBody')"
          />
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>

    <!-- Delete confirmation -->
    <BaseModal
      :open="pendingDelete !== null"
      :title="t('helpCenter.deleteFeedbackTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-sm text-muted">
        {{ t('helpCenter.deleteFeedbackBody') }}
      </p>

      <template #footer>
        <BaseButton variant="secondary" :disabled="deleting" @click="pendingDelete = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="confirmDelete">
          {{ t('action.delete') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
