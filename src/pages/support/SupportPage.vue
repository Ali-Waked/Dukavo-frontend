<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { HelpCircle, LifeBuoy, RefreshCw } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import HelpSearchBox from '@/components/help/HelpSearchBox.vue'
import HelpArticleCard from '@/components/help/HelpArticleCard.vue'
import { fetchHelpArticles, fetchHelpCategories } from '@/services/helpService'
import type { HelpArticleSummary, HelpCategorySummary } from '@/types/help'
import { helpCategoryIcon } from '@/utils/helpIcons'

/**
 * The Help Center inside the workspace.
 *
 * Signed-in readers get the same surface as the public one — search, the
 * category map, the popular and getting-started shelves — widened to their
 * visibility tier by the reader API. The marketing FAQ and waitlist
 * sections stay on the marketing page: this surface is for people who are
 * already inside, so it ends at "contact support" instead.
 */

const { t } = useI18n()
const route = useRoute()

const categories = ref<HelpCategorySummary[]>([])
const popular = ref<HelpArticleSummary[]>([])
const gettingStarted = ref<HelpArticleSummary[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const showSkeleton = computed(() => loading.value && categories.value.length === 0)

// A contextual link from a workspace screen deep-links here as `?q=…`; the
// search box picks it up as its starting term so the reader lands on results.
const initialQuery = computed(() => {
  const term = route.query.q
  return typeof term === 'string' ? term : ''
})

watch(
  () => route.query.q,
  () => {
    // Landing on a different term while already on the page reloads the
    // shelves too, so the whole surface reflects the new context.
    void load()
  },
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  const shelves = await Promise.allSettled([
    fetchHelpCategories(),
    fetchHelpArticles({ popular: true, per_page: 4 }),
    fetchHelpArticles({ featured: true, per_page: 3 }),
  ])

  const [categoryResult, popularResult, featuredResult] = shelves

  if (categoryResult.status === 'fulfilled') {
    categories.value = categoryResult.value
  }
  if (popularResult.status === 'fulfilled') {
    popular.value = popularResult.value.data
  }
  if (featuredResult.status === 'fulfilled') {
    gettingStarted.value = featuredResult.value.data
  }

  // The page is only broken when nothing at all could be fetched.
  if (categoryResult.status === 'rejected') {
    error.value = errorMessage(categoryResult.reason)
  }

  loading.value = false
}

// Articles resolve their copy on the server; switching language refetches
// them so the whole page changes together.
useLocaleRefresh(load)

onMounted(() => void load())
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('support.title')" :description="t('support.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="LifeBuoy" to="/contact">
          {{ t('help.contactCta') }}
        </BaseButton>
      </template>
    </PageHeader>

    <div class="surface p-5">
      <HelpSearchBox
        size="lg"
        authenticated
        base-path="/support"
        :initial-query="initialQuery"
        :key="initialQuery"
      />
      <p class="mt-3 text-small text-subtle">{{ t('help.searchHint') }}</p>
    </div>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div v-if="showSkeleton" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status">
      <span class="sr-only">{{ t('state.loading') }}</span>
      <div v-for="n in 6" :key="n" class="shimmer h-32 rounded-xl" />
    </div>

    <BaseEmptyState
      v-else-if="!error && categories.length === 0"
      :icon="HelpCircle"
      :title="t('help.emptyTitle')"
      :description="t('help.emptyBody')"
    />

    <template v-else-if="!error">
      <section :aria-label="t('help.categoriesTitle')">
        <h2 class="text-h4 font-semibold text-ink">{{ t('help.categoriesTitle') }}</h2>
        <p class="mt-0.5 text-small text-muted">{{ t('help.browseEyebrow') }}</p>

        <div class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <router-link
            v-for="category in categories"
            :key="category.id"
            :to="`/support/categories/${category.slug}`"
            class="group flex gap-4 rounded-xl border border-line bg-surface p-5 transition hover:border-brand-soft-border hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            <span
              class="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink"
            >
              <component :is="helpCategoryIcon(category.icon)" class="size-5" aria-hidden="true" />
            </span>
            <span class="min-w-0">
              <span class="block font-semibold text-ink transition group-hover:text-brand-ink">
                {{ category.name }}
              </span>
              <span v-if="category.description" class="mt-1 line-clamp-2 block text-small text-muted">
                {{ category.description }}
              </span>
              <span class="mt-2 block text-small text-subtle">
                {{ t('help.articleCount', { count: category.article_count }) }}
              </span>
            </span>
          </router-link>
        </div>
      </section>

      <section v-if="popular.length > 0" :aria-label="t('help.popularTitle')">
        <h2 class="text-h4 font-semibold text-ink">{{ t('help.popularTitle') }}</h2>
        <p class="mt-0.5 text-small text-muted">{{ t('help.popularBody') }}</p>
        <div class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <HelpArticleCard v-for="article in popular" :key="article.id" :article="article" base-path="/support" />
        </div>
      </section>

      <section v-if="gettingStarted.length > 0" :aria-label="t('help.gettingStartedTitle')">
        <h2 class="text-h4 font-semibold text-ink">{{ t('help.gettingStartedTitle') }}</h2>
        <p class="mt-0.5 text-small text-muted">{{ t('help.gettingStartedBody') }}</p>
        <div class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <HelpArticleCard
            v-for="article in gettingStarted"
            :key="article.id"
            :article="article"
            base-path="/support"
            featured
          />
        </div>
      </section>

      <section v-if="popular.length > 0 || gettingStarted.length > 0" class="surface p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('help.stillStuckTitle') }}</h2>
        <p class="mt-2 text-small text-muted">{{ t('help.stillStuckBody') }}</p>
        <BaseButton class="mt-4" variant="secondary" :icon="LifeBuoy" to="/contact">
          {{ t('help.contactCta') }}
        </BaseButton>
      </section>
    </template>
  </div>
</template>
