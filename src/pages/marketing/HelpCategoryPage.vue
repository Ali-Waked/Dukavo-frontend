<script setup lang="ts">
import AOS from 'aos'
import 'aos/dist/aos.css'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { HelpCircle } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { useSeo } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import Breadcrumbs from '@/components/marketing/Breadcrumbs.vue'
import HelpSearchBox from '@/components/help/HelpSearchBox.vue'
import HelpArticleCard from '@/components/help/HelpArticleCard.vue'
import { fetchPublicHelpArticles, fetchPublicHelpCategories } from '@/services/helpService'
import type { Paginated } from '@/types/api'
import type { HelpArticleSummary, HelpCategorySummary } from '@/types/help'
import { helpCategoryIcon } from '@/utils/helpIcons'

/**
 * One Help Center category.
 *
 * Articles inside a category follow the order the platform team chose, not
 * a date, because a category is a reading path: "Getting started" reads
 * top-to-bottom, "Payments" reads by need. The reader's article count is the
 * visitor's — a guest only sees the public guides inside it.
 */

const PER_PAGE = 12

const { t } = useI18n()
const { set: setSeo } = useSeo()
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
      fetchPublicHelpCategories(),
      fetchPublicHelpArticles({ category: slug.value, page: page.value, per_page: PER_PAGE }),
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

    setSeo({
      title: found.name,
      description: found.description ?? t('help.subtitle'),
      canonical: `${window.location.origin}/help/categories/${found.slug}`,
      type: 'website',
    })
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

onMounted(() => {
  AOS.init({ duration: 600, easing: 'ease-out-quart', once: true, offset: 120 })
  void load()
})
</script>

<template>
  <section class="py-10 md:py-16">
    <div class="mx-auto max-w-6xl px-4 md:px-6">
      <Breadcrumbs
        :items="[
          { label: t('help.title'), to: '/help' },
          { label: category?.name ?? t('help.categoryFallback') },
        ]"
        class="mb-8"
      />

      <div v-if="showSkeleton" class="mx-auto max-w-3xl" role="status">
        <span class="sr-only">{{ t('state.loading') }}</span>
        <div class="h-8 w-40 animate-pulse rounded bg-surface-3" />
        <div class="mt-5 h-12 w-full animate-pulse rounded bg-surface-3" />
        <div class="mt-3 h-12 w-2/3 animate-pulse rounded bg-surface-3" />
        <div class="mt-8 grid gap-5 sm:grid-cols-2">
          <div v-for="n in 4" :key="n" class="h-36 animate-pulse rounded-2xl bg-surface-3" />
        </div>
      </div>

      <BaseEmptyState v-else-if="notFound" :icon="HelpCircle" :title="t('help.notFoundTitle')" :description="t('help.notFoundBody')">
        <template #action>
          <BaseButton variant="secondary" to="/help">{{ t('help.backToHelp') }}</BaseButton>
        </template>
      </BaseEmptyState>

      <div v-else-if="error" class="mx-auto max-w-md text-center">
        <p class="text-muted">{{ error }}</p>
        <BaseButton class="mt-4" variant="secondary" @click="load()">{{ t('action.retry') }}</BaseButton>
      </div>

      <template v-else-if="category">
        <header class="flex flex-wrap items-start justify-between gap-6" data-aos="fade-up">
          <div class="flex min-w-0 items-start gap-4">
            <span
              class="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink"
            >
              <component :is="helpCategoryIcon(category.icon)" class="size-6" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <h1 class="text-display font-semibold tracking-tight text-ink">{{ category.name }}</h1>
              <p v-if="category.description" class="mt-3 max-w-2xl text-lead text-muted">
                {{ category.description }}
              </p>
              <p class="mt-3 text-small text-subtle">
                {{ t('help.articleCount', { count: category.article_count }) }}
              </p>
            </div>
          </div>

          <div class="w-full max-w-md">
            <HelpSearchBox base-path="/help" />
          </div>
        </header>

        <div class="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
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

            <div v-else class="grid gap-5 sm:grid-cols-2" data-aos="fade-up">
              <HelpArticleCard v-for="article in articles" :key="article.id" :article="article" />
            </div>

            <BasePagination
              v-if="meta && meta.last_page > 1"
              class="mt-10"
              :meta="meta"
              :disabled="loading"
              @change="changePage"
            />
          </div>

          <aside v-if="siblings.length > 0" class="hidden lg:block">
            <nav class="sticky top-28" :aria-label="t('help.otherCategories')">
              <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
                {{ t('help.otherCategories') }}
              </p>
              <ul class="mt-3 space-y-1 border-s border-line">
                <li v-for="sibling in siblings" :key="sibling.id">
                  <router-link
                    :to="`/help/categories/${sibling.slug}`"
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
  </section>
</template>
