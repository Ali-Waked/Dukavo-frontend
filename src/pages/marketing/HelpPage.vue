<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { HelpCircle, RefreshCw } from '@/components/icons'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { useSeo } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import PageHero from '@/components/marketing/PageHero.vue'
import SectionHeading from '@/components/marketing/SectionHeading.vue'
import FaqAccordion from '@/components/marketing/FaqAccordion.vue'
import HelpSearchBox from '@/components/help/HelpSearchBox.vue'
import HelpArticleCard from '@/components/help/HelpArticleCard.vue'
import { fetchPublicFaq } from '@/services/marketingService'
import { fetchPublicHelpArticles, fetchPublicHelpCategories } from '@/services/helpService'
import type { FaqEntry } from '@/types/marketing'
import type { HelpArticleSummary, HelpCategorySummary } from '@/types/help'
import { helpCategoryIcon } from '@/utils/helpIcons'
import { localizedFaqAnswer, localizedFaqQuestion } from '@/utils/localizedContent'

/**
 * Public help centre.
 *
 * The homepage of the Help Center: a search box that answers as you type, the
 * category map, and two curated shelves — the guides readers open most and
 * the ones chosen for getting started. The marketing FAQ stays a section
 * below: short answers live there, step-by-step guides live in articles, and
 * the same search behaviour (client-side over the small FAQ set, server-side
 * type-ahead over the article corpus) is not duplicated.
 */

const { t, locale } = useI18n()
const { set: setSeo } = useSeo()

const categories = ref<HelpCategorySummary[]>([])
const popular = ref<HelpArticleSummary[]>([])
const gettingStarted = ref<HelpArticleSummary[]>([])
const entries = ref<FaqEntry[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const faqGroups = computed(() => {
  const map = new Map<string, FaqEntry[]>()
  for (const entry of entries.value) {
    const question = localizedFaqQuestion(entry, locale.value)
    const answer = localizedFaqAnswer(entry, locale.value)
    const category = entry.category?.trim() || t('help.general')
    const bucket = map.get(category)
    if (bucket) {
      bucket.push({ ...entry, question, answer })
    } else {
      map.set(category, [{ ...entry, question, answer }])
    }
  }
  return [...map.entries()].map(([category, items]) => ({
    category,
    items: items.sort((a, b) => a.sort_order - b.sort_order),
  }))
})

const showSkeleton = computed(() => loading.value && categories.value.length === 0)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  const shelves = await Promise.allSettled([
    fetchPublicHelpCategories(),
    fetchPublicHelpArticles({ popular: true, per_page: 4 }),
    fetchPublicHelpArticles({ featured: true, per_page: 3 }),
    fetchPublicFaq(),
  ])

  const [categoryResult, popularResult, featuredResult, faqResult] = shelves

  if (categoryResult.status === 'fulfilled') {
    categories.value = categoryResult.value
  }
  if (popularResult.status === 'fulfilled') {
    popular.value = popularResult.value.data
  }
  if (featuredResult.status === 'fulfilled') {
    gettingStarted.value = featuredResult.value.data
  }
  if (faqResult.status === 'fulfilled') {
    entries.value = faqResult.value
  }

  // The page is only broken when nothing at all could be fetched.
  if (categoryResult.status === 'rejected') {
    error.value = errorMessage(categoryResult.reason)
  }

  loading.value = false
}

// Articles and FAQ entries are translated on the server; switching language
// refetches them so the whole page changes together.
useLocaleRefresh(load)

onMounted(() => {
  setSeo({
    title: t('help.title'),
    description: t('help.subtitle'),
    type: 'website',
  })
  AOS.init({ duration: 600, easing: 'ease-out-quart', once: true, offset: 120 })
  void load()
})
</script>

<template>
  <div>
    <PageHero
      :eyebrow="t('help.eyebrow')"
      :title="t('help.title')"
      :description="t('help.subtitle')"
      compact
    >
      <div class="mx-auto max-w-2xl">
        <HelpSearchBox size="lg" base-path="/help" />
        <p class="mt-3 text-center text-small text-subtle">
          {{ t('help.searchHint') }}
        </p>
      </div>
    </PageHero>

    <section class="py-12 md:py-16" aria-labelledby="help-categories-heading">
      <div class="mx-auto max-w-6xl px-4 md:px-6">
        <div v-if="showSkeleton" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status">
          <span class="sr-only">{{ t('state.loading') }}</span>
          <div v-for="n in 6" :key="n" class="h-36 animate-pulse rounded-2xl bg-surface-3" />
        </div>

        <BaseAlert v-else-if="error" tone="danger" :title="t('error.title')" class="mx-auto max-w-md">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <span>{{ error }}</span>
            <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
              {{ t('action.retry') }}
            </BaseButton>
          </div>
        </BaseAlert>

        <BaseEmptyState
          v-else-if="categories.length === 0"
          :icon="HelpCircle"
          :title="t('help.emptyTitle')"
          :description="t('help.emptyBody')"
        />

        <template v-else>
          <SectionHeading
            :eyebrow="t('help.browseEyebrow')"
            :title="t('help.categoriesTitle')"
            align="start"
          />

          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-aos="fade-up">
            <router-link
              v-for="category in categories"
              :key="category.id"
              :to="`/help/categories/${category.slug}`"
              class="group flex gap-4 rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-soft-border hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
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
        </template>

        <section
          v-if="popular.length > 0"
          class="mt-16"
          aria-labelledby="help-popular-heading"
          data-aos="fade-up"
        >
          <h2 id="help-popular-heading" class="text-h2 font-semibold text-ink">
            {{ t('help.popularTitle') }}
          </h2>
          <p class="mt-2 text-small text-muted">{{ t('help.popularBody') }}</p>
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <HelpArticleCard v-for="article in popular" :key="article.id" :article="article" />
          </div>
        </section>

        <section
          v-if="gettingStarted.length > 0"
          class="mt-16"
          aria-labelledby="help-starting-heading"
          data-aos="fade-up"
        >
          <h2 id="help-starting-heading" class="text-h2 font-semibold text-ink">
            {{ t('help.gettingStartedTitle') }}
          </h2>
          <p class="mt-2 text-small text-muted">{{ t('help.gettingStartedBody') }}</p>
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <HelpArticleCard
              v-for="article in gettingStarted"
              :key="article.id"
              :article="article"
              featured
            />
          </div>
        </section>
      </div>
    </section>

    <section
      v-if="faqGroups.length > 0"
      class="border-t border-line bg-surface-2 py-12 md:py-16"
      aria-labelledby="help-faq-heading"
    >
      <div class="mx-auto max-w-4xl px-4 md:px-6">
        <h2 id="help-faq-heading" class="text-h2 font-semibold text-ink">
          {{ t('help.faqSectionTitle') }}
        </h2>
        <p class="mt-2 text-small text-muted">{{ t('help.faqSectionBody') }}</p>

        <div class="mt-6 space-y-8" data-aos="fade-up">
          <section
            v-for="(group, index) in faqGroups"
            :key="group.category"
            :aria-labelledby="`help-group-${index}`"
          >
            <h3 :id="`help-group-${index}`" class="text-h4 font-semibold text-ink">
              {{ group.category }}
            </h3>
            <div class="mt-3">
              <FaqAccordion :items="group.items" :id-prefix="`help-group-${index}`" />
            </div>
          </section>
        </div>
      </div>
    </section>

    <section class="border-t border-line bg-surface-2 py-16">
      <div class="mx-auto max-w-4xl px-4 md:px-6">
        <div class="grid gap-5 md:grid-cols-2">
          <div class="rounded-2xl border border-line bg-surface p-6" data-aos="fade-up">
            <h2 class="text-h4 font-semibold text-ink">{{ t('help.stillStuckTitle') }}</h2>
            <p class="mt-2 text-small text-muted">{{ t('help.stillStuckBody') }}</p>
            <BaseButton class="mt-5" :icon="RefreshCw" to="/contact">
              {{ t('help.contactCta') }}
            </BaseButton>
          </div>
          <div class="rounded-2xl border border-line bg-surface p-6" data-aos="fade-up">
            <h2 class="text-h4 font-semibold text-ink">{{ t('help.accessTitle') }}</h2>
            <p class="mt-2 text-small text-muted">{{ t('help.accessBody') }}</p>
            <BaseButton class="mt-5" variant="secondary" to="/waitlist">
              {{ t('waitlist.submit') }}
            </BaseButton>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
