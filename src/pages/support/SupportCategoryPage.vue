<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, HelpCircle } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { ApiError } from '@/lib/axiosClient'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import HelpSearchBox from '@/components/help/HelpSearchBox.vue'
import HelpArticleCard from '@/components/help/HelpArticleCard.vue'
import { fetchHelpArticles, fetchHelpCategories } from '@/services/helpService'
import type { Paginated } from '@/types/api'
import type { HelpArticleSummary, HelpCategorySummary } from '@/types/help'
import { helpCategoryIcon } from '@/utils/helpIcons'

/**
 * One Help Center category inside the workspace.
 *
 * The reading path mirrors the public category page: articles keep the
 * order the platform team chose, and the reader's count is the signed-in
 * member's — which is what makes this surface useful: guides limited to
 * merchants appear here and not on the marketing site.
 */

const PER_PAGE = 12

const { t } = useI18n()
const route = useRoute()

const slug = computed(() => String(route.params.slug ?? ''))

const category = ref<HelpCategorySummary | null>(null)
const articles = ref<HelpArticleSummary[]>([])
const meta = ref<Paginated<HelpArticleSummary>['meta'] | null>(null)
const siblings = ref<HelpCategorySummary[]>([])
const loading = ref(true)
const notFound = ref(false)
const error = ref<string | null>(null)
const page = ref(1)

const showSkeleton = computed(() => loading.value && articles.value.length === 0 && !notFound.value)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(options: { preserve?: boolean } = {}): Promise<void> {
  const preserve = options.preserve === true && articles.value.length > 0

  loading.value = !preserve
  notFound.value = false
  error.value = null

  if (!preserve) {
    category.value = null
    articles.value = []
    meta.value = null
  }

  try {
    const [allCategories, result] = await Promise.all([
      fetchHelpCategories(),
      fetchHelpArticles({ category: slug.value, page: page.value, per_page: PER_PAGE }),
    ])

    const found = allCategories.find((item) => item.slug === slug.value)

    if (!found) {
      notFound.value = true
      return
    }

    category.value = found
    articles.value = result.data
    meta.value = result.meta
    siblings.value = allCategories.filter((item) => item.slug !== slug.value)
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function changePage(next: number): void {
  page.value = next
  void load({ preserve: true })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(slug, () => {
  page.value = 1
  void load()
})

// Articles are translated on the server; switching language refetches them.
useLocaleRefresh(() => load({ preserve: true }))

onMounted(() => void load())
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="category?.name ?? t('help.categoryFallback')" :description="category?.description ?? undefined">
      <template #actions>
        <BaseButton variant="ghost" :icon="ArrowLeft" to="/support">
          {{ t('help.backToHelp') }}
        </BaseButton>
      </template>
    </PageHeader>

    <div v-if="showSkeleton" role="status">
      <span class="sr-only">{{ t('state.loading') }}</span>
      <div class="grid gap-4 sm:grid-cols-2">
        <div v-for="n in 4" :key="n" class="shimmer h-36 rounded-xl" />
      </div>
    </div>

    <BaseEmptyState v-else-if="notFound" :icon="HelpCircle" :title="t('help.notFoundTitle')" :description="t('help.notFoundBody')">
      <template #action>
        <BaseButton variant="secondary" to="/support">{{ t('help.backToHelp') }}</BaseButton>
      </template>
    </BaseEmptyState>

    <div v-else-if="error">
      <p class="text-muted">{{ error }}</p>
      <BaseButton class="mt-4" variant="secondary" @click="load()">{{ t('action.retry') }}</BaseButton>
    </div>

    <template v-else-if="category">
      <div class="surface flex flex-wrap items-center justify-between gap-4 p-5">
        <div class="flex min-w-0 items-center gap-4">
          <span
            class="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink"
          >
            <component :is="helpCategoryIcon(category.icon)" class="size-6" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <h1 class="text-h3 font-semibold tracking-tight text-ink">{{ category.name }}</h1>
            <p class="mt-1 text-small text-subtle">
              {{ t('help.articleCount', { count: category.article_count }) }}
            </p>
          </div>
        </div>

        <div class="w-full max-w-md">
          <HelpSearchBox authenticated base-path="/support" />
        </div>
      </div>

      <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_14rem]">
        <div class="min-w-0">
          <BaseEmptyState
            v-if="articles.length === 0"
            :icon="HelpCircle"
            :title="t('help.categoryEmptyTitle')"
            :description="t('help.categoryEmptyBody')"
          >
            <template #action>
              <BaseButton variant="secondary" to="/contact">
                {{ t('help.contactCta') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <div v-else class="grid gap-4 sm:grid-cols-2">
            <HelpArticleCard
              v-for="article in articles"
              :key="article.id"
              :article="article"
              base-path="/support"
            />
          </div>

          <BasePagination
            v-if="meta && meta.last_page > 1"
            class="mt-8"
            :meta="meta"
            :disabled="loading"
            @change="changePage"
          />
        </div>

        <aside v-if="siblings.length > 0" class="hidden xl:block">
          <nav class="sticky top-24" :aria-label="t('help.otherCategories')">
            <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('help.otherCategories') }}
            </p>
            <ul class="mt-3 space-y-1 border-s border-line">
              <li v-for="sibling in siblings" :key="sibling.id">
                <router-link
                  :to="`/support/categories/${sibling.slug}`"
                  class="-ms-px flex items-center justify-between gap-2 border-s-2 border-transparent px-3 py-2 text-small text-muted transition hover:border-brand-700 hover:text-ink"
                >
                  <span class="truncate">{{ sibling.name }}</span>
                  <span class="text-subtle">{{ sibling.article_count }}</span>
                </router-link>
              </li>
            </ul>
          </nav>
        </aside>
      </div>
    </template>
  </div>
</template>
