<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  Archive,
  ArchiveRestore,
  FileText,
  Globe,
  HelpCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Trash2,
} from '@/components/icons'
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
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import AITranslationAssistant from '@/components/translation/AITranslationAssistant.vue'
import {
  archiveHelpArticle,
  deleteHelpArticle,
  fetchHelpArticles,
  fetchHelpCategories,
  publishHelpArticle,
  restoreHelpArticle,
  unpublishHelpArticle,
} from '@/services/platformHelpService'
import type { Paginated } from '@/types/api'
import type {
  HelpArticleListRecord,
  HelpArticleStatus,
  HelpArticleVisibility,
  HelpCategoryRecord,
} from '@/types/help'
import { formatDateTime } from '@/utils/format'

/**
 * Help Center article administration.
 *
 * The editorial state (draft, in review, published, archived) is changed
 * through explicit actions rather than a select in a form, so each decision
 * is one named request — the same convention as the payment hub. Everything
 * else about an article is edited on the dedicated form page.
 */

const PER_PAGE = 15

const { t } = useI18n()
const toast = useToast()

const rows = ref<HelpArticleListRecord[]>([])
const meta = ref<Paginated<HelpArticleListRecord>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)

const categories = ref<HelpCategoryRecord[]>([])

const query = ref('')
const debouncedQuery = useDebounce(query, 300)
const statusFilter = ref('')
const visibilityFilter = ref('')
const categoryFilter = ref('')

/** Static label maps — `t` needs a literal key, not a template string. */
const statusLabels = computed<Record<string, string>>(() => ({
  draft: t('helpCenter.statusDraft'),
  in_review: t('helpCenter.statusInReview'),
  published: t('helpCenter.statusPublished'),
  archived: t('helpCenter.statusArchived'),
}))

const visibilityLabels = computed<Record<string, string>>(() => ({
  public: t('helpCenter.visibilityPublic'),
  authenticated: t('helpCenter.visibilityAuthenticated'),
  merchants: t('helpCenter.visibilityMerchants'),
  platform: t('helpCenter.visibilityPlatform'),
}))

const statusOptions = computed(() => [
  { value: '', label: t('filter.anyStatus') },
  { value: 'draft', label: t('helpCenter.statusDraft') },
  { value: 'in_review', label: t('helpCenter.statusInReview') },
  { value: 'published', label: t('helpCenter.statusPublished') },
  { value: 'archived', label: t('helpCenter.statusArchived') },
])

const visibilityOptions = computed(() => [
  { value: '', label: t('filter.anyVisibility') },
  { value: 'public', label: t('helpCenter.visibilityPublic') },
  { value: 'authenticated', label: t('helpCenter.visibilityAuthenticated') },
  { value: 'merchants', label: t('helpCenter.visibilityMerchants') },
  { value: 'platform', label: t('helpCenter.visibilityPlatform') },
])

const categoryOptions = computed(() => [
  { value: '', label: t('filter.anyCategory') },
  ...categories.value.map((category) => ({
    value: String(category.id),
    label: category.name,
  })),
])

const columns = computed<TableColumn[]>(() => [
  { key: 'title', label: t('helpCenter.articlesField') },
  { key: 'status', label: t('common.status'), width: '8rem' },
  { key: 'visibility', label: t('helpCenter.visibilityField'), width: '8rem' },
  { key: 'readers', label: t('helpCenter.readersField'), width: '10rem' },
  { key: 'updated', label: t('common.updatedAt') },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const hasFilters = computed(
  () =>
    query.value.trim() !== ''
    || statusFilter.value !== ''
    || visibilityFilter.value !== ''
    || categoryFilter.value !== '',
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/** Load the small category list once for the filter dropdown. */
async function loadCategories(): Promise<void> {
  try {
    const collected: HelpCategoryRecord[] = []
    for (let current = 1; current <= 20; current += 1) {
      const result = await fetchHelpCategories({ page: current, per_page: 100 })
      collected.push(...result.data)
      if (result.meta.current_page >= result.meta.last_page) break
    }
    categories.value = collected
  } catch {
    // The filter simply offers fewer choices; the article list still loads.
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await fetchHelpArticles({
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedQuery.value || undefined,
      status: (statusFilter.value || undefined) as HelpArticleStatus | undefined,
      visibility: (visibilityFilter.value || undefined) as HelpArticleVisibility | undefined,
      category: categoryFilter.value ? Number(categoryFilter.value) : undefined,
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

watch([statusFilter, visibilityFilter, categoryFilter], () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

function clearFilters(): void {
  query.value = ''
  statusFilter.value = ''
  visibilityFilter.value = ''
  categoryFilter.value = ''
}

onMounted(() => {
  void loadCategories()
  void load()
})

/* ------------------------------------------------- editorial transitions */

const busyId = ref<number | null>(null)

/** The actions a row offers given its current editorial state. */
function transitionsFor(article: HelpArticleListRecord): Array<{
  label: string
  icon: unknown
  run: () => Promise<void>
}> {
  const actions: Array<{ label: string; icon: unknown; run: () => Promise<void> }> = []

  if (article.status !== 'published') {
    actions.push({
      label: t('helpCenter.publish'),
      icon: Rocket,
      run: () => runTransition(article.id, publishHelpArticle, 'helpCenter.articlePublished'),
    })
  } else {
    actions.push({
      label: t('helpCenter.unpublish'),
      icon: Archive,
      run: () => runTransition(article.id, unpublishHelpArticle, 'helpCenter.articleUnpublished'),
    })
  }

  if (article.status !== 'archived') {
    actions.push({
      label: t('helpCenter.archive'),
      icon: Archive,
      run: () => runTransition(article.id, archiveHelpArticle, 'helpCenter.articleArchived'),
    })
  } else {
    actions.push({
      label: t('helpCenter.restore'),
      icon: ArchiveRestore,
      run: () => runTransition(article.id, restoreHelpArticle, 'helpCenter.articleRestored'),
    })
  }

  return actions
}

async function runTransition(
  id: number,
  action: (id: number) => Promise<unknown>,
  messageKey: 'helpCenter.articlePublished' | 'helpCenter.articleUnpublished' | 'helpCenter.articleArchived' | 'helpCenter.articleRestored',
): Promise<void> {
  if (busyId.value !== null) return

  busyId.value = id
  try {
    await action(id)
    toast.success(t(messageKey))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    busyId.value = null
  }
}

/* --------------------------------------------------------------- delete */

const pendingDelete = ref<HelpArticleListRecord | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const article = pendingDelete.value
  if (!article) return

  deleting.value = true
  try {
    await deleteHelpArticle(article.id)
    toast.success(t('helpCenter.articleDeleted'))
    pendingDelete.value = null
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    deleting.value = false
  }
}

/* ----------------------------------------------------------- translation */

const translationTarget = ref<HelpArticleListRecord | null>(null)
const translationOpen = ref(false)

function openTranslations(article: HelpArticleListRecord): void {
  translationTarget.value = article
  translationOpen.value = true
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('helpCenter.articlesTitle')" :description="t('helpCenter.articlesSubtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('action.refresh') }}
        </BaseButton>
        <BaseButton :icon="Plus" to="/help-center/articles/new">
          {{ t('helpCenter.createArticle') }}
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

    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput
        v-model="query"
        class="min-w-56 flex-1"
        type="search"
        :label="t('filter.search')"
        :placeholder="t('helpCenter.articlesSearchPlaceholder')"
      />
      <BaseSelect v-model="statusFilter" class="w-44" :label="t('common.status')" :options="statusOptions" />
      <BaseSelect v-model="visibilityFilter" class="w-44" :label="t('helpCenter.visibilityField')" :options="visibilityOptions" />
      <BaseSelect v-if="categories.length > 0" v-model="categoryFilter" class="w-48" :label="t('helpCenter.categoryName')" :options="categoryOptions" />
      <BaseButton v-if="hasFilters" variant="ghost" @click="clearFilters">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="article in rows" :key="article.id">
          <td class="max-w-md px-4 py-3">
            <router-link
              :to="`/help-center/articles/${article.id}/edit`"
              class="block font-medium text-ink transition hover:text-brand-ink"
            >
              <span class="line-clamp-2">{{ article.title }}</span>
            </router-link>
            <span v-if="article.category" class="mt-0.5 block text-small text-muted">
              {{ article.category.name }}
            </span>
            <span v-if="article.is_featured" class="mt-1 inline-flex">
              <BaseBadge tone="brand" size="sm">{{ t('helpCenter.featured') }}</BaseBadge>
            </span>
          </td>

          <td class="px-4 py-3">
            <BaseBadge
              :tone="article.status === 'published' ? 'success' : article.status === 'archived' ? 'neutral' : 'warning'"
              dot
            >
              {{ statusLabels[article.status] ?? article.status }}
            </BaseBadge>
          </td>

          <td class="px-4 py-3 text-muted">
            {{ visibilityLabels[article.visibility] ?? article.visibility }}
          </td>

          <td class="px-4 py-3">
            <span class="block text-small text-muted tabular-nums">
              {{ t('helpCenter.viewsCount', { count: article.view_count }) }}
            </span>
            <span class="block text-small text-subtle tabular-nums">
              {{
                article.helpfulness === null
                  ? t('helpCenter.noVotesYet')
                  : t('helpCenter.helpfulnessPercent', { percent: Math.round(article.helpfulness * 100) })
              }}
            </span>
          </td>

          <td class="px-4 py-3 text-muted tabular-nums">
            {{ formatDateTime(article.updated_at ?? article.published_at) }}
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
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); $router.push(`/help-center/articles/${article.id}/edit`)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openTranslations(article)"
                  >
                    <Globe class="size-4 text-muted" />
                    {{ t('translation.open') }}
                  </button>

                  <button
                    v-for="transition in transitionsFor(article)"
                    :key="transition.label"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    :disabled="busyId === article.id"
                    @click="close(); void transition.run()"
                  >
                    <component :is="transition.icon" class="size-4 text-muted" />
                    {{ transition.label }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); pendingDelete = article"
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
            :icon="FileText"
            :title="t('helpCenter.articlesEmptyTitle')"
            :description="t('helpCenter.articlesEmptyBody')"
          >
            <template #action>
              <BaseButton :icon="Plus" to="/help-center/articles/new">
                {{ t('helpCenter.createArticle') }}
              </BaseButton>
            </template>
          </BaseEmptyState>
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>

    <!-- Delete confirmation -->
    <BaseModal
      :open="pendingDelete !== null"
      :title="t('helpCenter.deleteArticleTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-sm text-muted">
        {{ t('helpCenter.deleteArticleBody', { title: pendingDelete?.title ?? '' }) }}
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

    <AITranslationAssistant
      v-if="translationTarget"
      v-model:open="translationOpen"
      entity="help_article"
      :record-id="translationTarget.id"
      :entity-name="translationTarget.title"
      surface="platform"
      @changed="load"
    />
  </div>
</template>
