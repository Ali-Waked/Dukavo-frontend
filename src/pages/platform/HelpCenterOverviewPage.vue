<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  Eye,
  FileText,
  FolderTree,
  HelpCircle,
  LifeBuoy,
  Plus,
  RefreshCw,
  Search,
  ThumbsUp,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import { fetchHelpAnalyticsOverview } from '@/services/platformHelpService'
import type { HelpOverviewAnalytics } from '@/types/help'
import { formatDateTime } from '@/utils/format'

/**
 * Help Center overview.
 *
 * The maintenance view of Dukavo's product documentation: what exists, in
 * which editorial state, and the two queues that need a human — categories
 * left empty by an edit, and the articles most recently touched. Every number
 * is a real aggregate over the content tables; nothing is estimated.
 */

const { t } = useI18n()
const route = useRoute()

const overview = ref<HelpOverviewAnalytics | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const statusRows = computed(() => {
  const totals = overview.value?.totals
  if (!totals) return []
  return [
    { key: 'published', label: t('helpCenter.statusPublished'), count: totals.by_status.published },
    { key: 'in_review', label: t('helpCenter.statusInReview'), count: totals.by_status.in_review },
    { key: 'draft', label: t('helpCenter.statusDraft'), count: totals.by_status.draft },
    { key: 'archived', label: t('helpCenter.statusArchived'), count: totals.by_status.archived },
  ]
})

const visibilityRows = computed(() => {
  const totals = overview.value?.totals
  if (!totals) return []
  return [
    { key: 'public', label: t('helpCenter.visibilityPublic'), count: totals.by_visibility.public },
    { key: 'authenticated', label: t('helpCenter.visibilityAuthenticated'), count: totals.by_visibility.authenticated },
    { key: 'merchants', label: t('helpCenter.visibilityMerchants'), count: totals.by_visibility.merchants },
    { key: 'platform', label: t('helpCenter.visibilityPlatform'), count: totals.by_visibility.platform },
  ]
})

const helpfulnessPercent = computed(() => {
  const ratio = overview.value?.totals.helpfulness_ratio
  return ratio === null || ratio === undefined ? null : `${Math.round(ratio * 100)}%`
})

/** Static label map — `t` needs a literal key, not a template string. */
const statusLabels = computed<Record<string, string>>(() => ({
  draft: t('helpCenter.statusDraft'),
  in_review: t('helpCenter.statusInReview'),
  published: t('helpCenter.statusPublished'),
  archived: t('helpCenter.statusArchived'),
}))

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    overview.value = await fetchHelpAnalyticsOverview()
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(load)

// Support jumping straight to a maintenance queue from another page's link.
const emptyHighlighted = computed(() => route.hash === '#empty-categories')
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('helpCenter.title')" :description="t('helpCenter.subtitle')">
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

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        :label="t('helpCenter.statPublished')"
        :value="loading ? '' : String(overview?.totals.published_articles ?? 0)"
        :icon="FileText"
        :loading="loading"
        :hint="t('helpCenter.statPublishedHint')"
      />
      <StatCard
        :label="t('helpCenter.statSearches')"
        :value="loading ? '' : String(overview?.totals.searches_last_window ?? 0)"
        :icon="Search"
        :loading="loading"
        :hint="t('helpCenter.statSearchesHint')"
      />
      <StatCard
        :label="t('helpCenter.statViews')"
        :value="loading ? '' : String(overview?.totals.published_views ?? 0)"
        :icon="Eye"
        :loading="loading"
      />
      <StatCard
        :label="t('helpCenter.statHelpful')"
        :value="loading || helpfulnessPercent === null ? '—' : helpfulnessPercent"
        :icon="ThumbsUp"
        :loading="loading"
        :hint="
          overview
            ? t('helpCenter.statHelpfulHint', {
                helpful: overview.totals.helpful_votes,
                total: overview.totals.helpful_votes + overview.totals.unhelpful_votes,
              })
            : undefined
        "
      />
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <div class="surface p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.byStatusTitle') }}</h2>
        <ul class="mt-4 space-y-3">
          <li
            v-for="row in statusRows"
            :key="row.key"
            class="flex items-center justify-between gap-3 text-sm"
          >
            <span class="text-muted">{{ row.label }}</span>
            <BaseBadge
              :tone="row.key === 'published' ? 'success' : row.key === 'archived' ? 'neutral' : 'warning'"
              dot
            >
              {{ row.count }}
            </BaseBadge>
          </li>
        </ul>
        <p class="mt-4 border-t border-line pt-3 text-small text-subtle">
          {{ t('helpCenter.totalCategories', { count: overview?.totals.categories ?? 0 }) }}
        </p>
      </div>

      <div class="surface p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.byVisibilityTitle') }}</h2>
        <ul class="mt-4 space-y-3">
          <li
            v-for="row in visibilityRows"
            :key="row.key"
            class="flex items-center justify-between gap-3 text-sm"
          >
            <span class="text-muted">{{ row.label }}</span>
            <span class="font-medium text-ink tabular-nums">{{ row.count }}</span>
          </li>
        </ul>
        <p class="mt-4 border-t border-line pt-3 text-small text-subtle">
          {{ t('helpCenter.visibilityNote') }}
        </p>
      </div>
    </div>

    <div class="surface p-5" :class="emptyHighlighted ? 'ring-2 ring-brand-soft' : undefined">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.emptyCategoriesTitle') }}</h2>
          <p class="mt-1 text-small text-muted">{{ t('helpCenter.emptyCategoriesBody') }}</p>
        </div>
        <BaseButton variant="ghost" :icon="FolderTree" to="/help-center/categories">
          {{ t('helpCenter.manageCategories') }}
        </BaseButton>
      </div>

      <BaseSkeleton v-if="loading" class="mt-4 h-16 w-full" />

      <BaseEmptyState
        v-else-if="!overview || overview.empty_categories.length === 0"
        :icon="LifeBuoy"
        :title="t('helpCenter.noEmptyCategories')"
        :description="t('helpCenter.noEmptyCategoriesBody')"
        class="mt-3"
      />

      <ul v-else class="mt-4 divide-y divide-line">
        <li
          v-for="category in overview.empty_categories"
          :key="category.id"
          class="flex items-center justify-between gap-3 py-2.5 text-sm"
        >
          <span class="font-medium text-ink">{{ category.name }}</span>
          <BaseButton
            size="sm"
            variant="secondary"
            @click="$router.push(`/help-center/categories?focus=${category.slug}`)"
          >
            {{ t('action.edit') }}
          </BaseButton>
        </li>
      </ul>
    </div>

    <div class="surface p-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-h4 font-semibold text-ink">{{ t('helpCenter.recentlyUpdatedTitle') }}</h2>
        <BaseButton variant="ghost" :icon="FileText" to="/help-center/articles">
          {{ t('helpCenter.manageArticles') }}
        </BaseButton>
      </div>

      <BaseSkeleton v-if="loading" class="mt-4 h-16 w-full" />

      <BaseEmptyState
        v-else-if="!overview || overview.recently_updated.length === 0"
        :icon="HelpCircle"
        :title="t('helpCenter.emptyTitle')"
        :description="t('helpCenter.emptyBody')"
        class="mt-3"
      />

      <ul v-else class="mt-4 divide-y divide-line">
        <li
          v-for="article in overview.recently_updated"
          :key="article.id"
          class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
        >
          <router-link
            :to="`/help-center/articles/${article.id}/edit`"
            class="min-w-0 font-medium text-ink transition hover:text-brand-ink"
          >
            <span class="line-clamp-1">{{ article.title }}</span>
            <span v-if="article.category" class="block text-small font-normal text-muted">
              {{ article.category }}
            </span>
          </router-link>
          <span class="flex items-center gap-2">
            <BaseBadge
              :tone="article.status === 'published' ? 'success' : 'neutral'"
              dot
            >
              {{ statusLabels[article.status] ?? article.status }}
            </BaseBadge>
            <span class="text-small text-subtle tabular-nums">
              {{ formatDateTime(article.updated_at) }}
            </span>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
