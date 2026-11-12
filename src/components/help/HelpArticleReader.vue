<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, Clock, HelpCircle, Play } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { useSeo, type SeoAlternate } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import Breadcrumbs from '@/components/marketing/Breadcrumbs.vue'
import HelpFeedbackWidget from '@/components/help/HelpFeedbackWidget.vue'
import { fetchHelpArticle, fetchPublicHelpArticle } from '@/services/helpService'
import type { HelpArticle } from '@/types/help'
import { contentDirection } from '@/utils/localizedContent'
import { formatDate } from '@/utils/format'

/**
 * The Help Center article reading surface.
 *
 * One component serves the anonymous marketing page (`/help/articles/...`)
 * and the signed-in dashboard surface (`/support/articles/...`): the reader
 * API has two halves with identical resources, so only the fetch and the
 * link base change. SEO metadata (canonical URL, hreflang pair, JSON-LD) is
 * the public page's business — an app page behind authentication is not
 * advertised to search engines, so it opts out.
 *
 * The body arrives as sanitised HTML and is rendered as markup. After paint
 * the headings are given stable ids and collected into a table of contents;
 * the reader's language is resolved by the API with English as the
 * field-by-field fallback.
 */

interface TocItem {
  id: string
  text: string
  level: number
}

const props = withDefaults(
  defineProps<{
    /** Which half of the reader API to load from. */
    authenticated?: boolean
    /** Route base for links, e.g. `/help` or `/support`. */
    basePath?: string
    /** Public pages advertise the canonical URL and structured data. */
    withSeo?: boolean
  }>(),
  {
    authenticated: false,
    basePath: '/help',
    withSeo: false,
  },
)

const { t, locale, dir } = useI18n()
const { set: setSeo } = useSeo()
const route = useRoute()

const article = ref<HelpArticle | null>(null)
const loading = ref(true)
const notFound = ref(false)
const error = ref<string | null>(null)
const bodyEl = ref<HTMLElement | null>(null)
const toc = ref<TocItem[]>([])
const activeId = ref('')

let observer: IntersectionObserver | null = null

const slug = computed(() => String(route.params.slug ?? ''))
const articleDir = computed(() => contentDirection(article.value?.locale, dir.value))

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function teardownObserver(): void {
  observer?.disconnect()
  observer = null
}

function buildToc(): void {
  teardownObserver()
  const root = bodyEl.value
  if (!root) {
    toc.value = []
    return
  }

  const headings = Array.from(root.querySelectorAll<HTMLElement>('h2, h3'))
  toc.value = headings.map((heading, index) => {
    if (!heading.id) {
      heading.id = `section-${index + 1}`
    }
    return {
      id: heading.id,
      text: heading.textContent?.trim() ?? '',
      level: heading.tagName === 'H2' ? 2 : 3,
    }
  })

  activeId.value = toc.value[0]?.id ?? ''

  if (typeof IntersectionObserver === 'undefined' || toc.value.length === 0) {
    return
  }

  observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible[0]) {
        activeId.value = visible[0].target.id
      }
    },
    { rootMargin: '-100px 0px -65% 0px', threshold: [0, 1] },
  )

  for (const item of toc.value) {
    const element = document.getElementById(item.id)
    if (element) observer.observe(element)
  }
}

function applySeo(loaded: HelpArticle): void {
  const articleUrl = `${window.location.origin}${props.basePath}/articles/${loaded.localized_slug}`

  // The canonical English URL is always advertised; when the article is
  // served in another language with its own approved localized slug, that
  // URL joins it. The API resolves copy per request, so the pair is exactly
  // what the reader is looking at — never a guessed slug.
  const alternates: SeoAlternate[] = [
    { hreflang: 'en', href: `${window.location.origin}${props.basePath}/articles/${loaded.slug}` },
  ]

  if (loaded.locale && loaded.locale !== 'en' && loaded.localized_slug !== loaded.slug) {
    alternates.push({
      hreflang: loaded.locale,
      href: `${window.location.origin}${props.basePath}/articles/${loaded.localized_slug}`,
    })
  }

  setSeo({
    title: loaded.meta_title || loaded.title,
    description: loaded.meta_description || loaded.excerpt || undefined,
    canonical: articleUrl,
    image: loaded.cover_image_url,
    type: 'article',
    alternates,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: loaded.title,
      description: loaded.meta_description || loaded.excerpt || undefined,
      image: loaded.cover_image_url || undefined,
      datePublished: loaded.published_at || undefined,
      dateModified: loaded.updated_at || loaded.published_at || undefined,
      author: loaded.author
        ? { '@type': 'Person', name: loaded.author.name }
        : { '@type': 'Organization', name: 'Dukavo' },
      publisher: { '@type': 'Organization', name: 'Dukavo' },
      mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
      ...(loaded.video_url ? { video: loaded.video_url } : {}),
    },
  })
}

async function load(options: { preserve?: boolean } = {}): Promise<void> {
  const preserve = options.preserve === true && article.value !== null

  loading.value = !preserve
  notFound.value = false
  error.value = null

  if (!preserve) {
    article.value = null
    toc.value = []
    teardownObserver()
  }

  try {
    const result = props.authenticated
      ? await fetchHelpArticle(slug.value)
      : await fetchPublicHelpArticle(slug.value)

    article.value = result
    if (props.withSeo) {
      applySeo(result)
    }
    await nextTick()
    buildToc()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 404) {
      notFound.value = true
      return
    }
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(() => void load())

watch(slug, () => void load())

// Language changes keep the current article painted while the translated copy
// arrives, then replace it in place; clearing `article` here would make the
// whole page collapse to a skeleton on every switch.
useLocaleRefresh(() => load({ preserve: true }))

onBeforeUnmount(teardownObserver)
</script>

<template>
  <div>
    <Breadcrumbs
      :items="[
        { label: t('help.title'), to: basePath },
        ...(article?.category
          ? [{ label: article.category.name, to: `${basePath}/categories/${article.category.slug}` }]
          : []),
        { label: article?.title ?? t('help.articleFallback') },
      ]"
      class="mb-8"
    />

    <div v-if="loading" class="mx-auto max-w-3xl" role="status">
      <span class="sr-only">{{ t('state.loading') }}</span>
      <div class="h-8 w-32 animate-pulse rounded bg-surface-3" />
      <div class="mt-5 h-12 w-full animate-pulse rounded bg-surface-3" />
      <div class="mt-3 h-12 w-3/4 animate-pulse rounded bg-surface-3" />
      <div class="mt-8 space-y-3">
        <div v-for="n in 6" :key="n" class="h-4 w-full animate-pulse rounded bg-surface-3" />
      </div>
    </div>

    <BaseEmptyState
      v-else-if="notFound"
      :icon="HelpCircle"
      :title="t('help.notFoundTitle')"
      :description="t('help.notFoundBody')"
    >
      <template #action>
        <BaseButton variant="secondary" :to="basePath">{{ t('help.backToHelp') }}</BaseButton>
      </template>
    </BaseEmptyState>

    <div v-else-if="error" class="mx-auto max-w-md text-center">
      <p class="text-muted">{{ error }}</p>
      <BaseButton class="mt-4" variant="secondary" @click="load()">
        {{ t('action.retry') }}
      </BaseButton>
    </div>

    <article
      v-else-if="article"
      :dir="articleDir"
      :lang="article.locale ?? locale"
      class="lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-12"
    >
      <div class="min-w-0">
        <header>
          <p
            v-if="article.category"
            class="text-caption font-semibold uppercase tracking-[0.14em] text-brand-ink"
          >
            {{ article.category.name }}
          </p>
          <h1 class="mt-3 text-display font-semibold tracking-tight text-ink">{{ article.title }}</h1>
          <p v-if="article.excerpt" class="mt-4 text-lead text-muted">{{ article.excerpt }}</p>

          <div class="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-small text-subtle">
            <span v-if="article.author">{{ article.author.name }}</span>
            <span v-if="article.published_at">
              <time :datetime="article.published_at">{{ formatDate(article.published_at) }}</time>
            </span>
            <span v-if="article.updated_at && article.updated_at !== article.published_at">
              {{ t('help.updatedAt', { date: formatDate(article.updated_at) }) }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Clock class="size-3.5" aria-hidden="true" />
              {{ t('help.readingTime', { minutes: article.reading_minutes }) }}
            </span>
          </div>

          <div v-if="article.tags && article.tags.length > 0" class="mt-4 flex flex-wrap gap-2">
            <span
              v-for="tag in article.tags"
              :key="tag.slug"
              class="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-caption text-muted"
            >
              {{ tag.name }}
            </span>
          </div>
        </header>

        <div
          v-if="article.cover_image_url"
          class="mt-8 aspect-[16/8] w-full overflow-hidden rounded-2xl"
        >
          <img
            :src="article.cover_image_url"
            :alt="article.title"
            class="size-full object-cover"
            loading="eager"
          />
        </div>

        <a
          v-if="article.video_url"
          :href="article.video_url"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-8 flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-4 transition hover:border-brand-soft-border"
        >
          <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
            <Play class="size-5" aria-hidden="true" />
          </span>
          <span class="min-w-0">
            <span class="block text-small font-medium text-ink">{{ t('help.watchVideo') }}</span>
            <span class="block truncate text-small text-muted">{{ article.video_url }}</span>
          </span>
        </a>

        <!-- Sanitised server-side against a prose allow-list. -->
        <div ref="bodyEl" class="rich-content mt-8" v-html="article.body" />

        <nav
          v-if="article.previous || article.next"
          class="mt-10 grid gap-4 border-t border-line pt-6 sm:grid-cols-2"
          :aria-label="t('help.continueReading')"
        >
          <router-link
            v-if="article.previous"
            :to="`${basePath}/articles/${article.previous.slug}`"
            class="group rounded-xl border border-line bg-surface p-4 transition hover:border-brand-soft-border"
          >
            <span class="flex items-center gap-1.5 text-small text-subtle">
              <ArrowLeft class="size-3.5 rtl:rotate-180" aria-hidden="true" />
              {{ t('help.previousArticle') }}
            </span>
            <span class="mt-1 block font-medium text-ink transition group-hover:text-brand-ink">
              {{ article.previous.title }}
            </span>
          </router-link>
          <span v-else />

          <router-link
            v-if="article.next"
            :to="`${basePath}/articles/${article.next.slug}`"
            class="group rounded-xl border border-line bg-surface p-4 text-end transition hover:border-brand-soft-border sm:col-start-2"
          >
            <span class="text-small text-subtle">{{ t('help.nextArticle') }}</span>
            <span class="mt-1 block font-medium text-ink transition group-hover:text-brand-ink">
              {{ article.next.title }}
            </span>
          </router-link>
        </nav>

        <div class="mt-8">
          <HelpFeedbackWidget :slug="article.slug" :authenticated="authenticated" />
        </div>

        <div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <BaseButton variant="ghost" :icon="ArrowLeft" :to="basePath">
            {{ t('help.backToHelp') }}
          </BaseButton>
          <router-link
            v-if="article.category"
            :to="`${basePath}/categories/${article.category.slug}`"
            class="text-small font-medium text-brand-ink underline underline-offset-2"
          >
            {{ t('help.moreInCategory', { category: article.category.name }) }}
          </router-link>
        </div>
      </div>

      <aside v-if="toc.length > 1" class="hidden lg:block">
        <nav class="sticky top-28" :aria-label="t('help.onThisPage')">
          <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('help.onThisPage') }}
          </p>
          <ul class="mt-3 space-y-0.5 border-s border-line">
            <li v-for="item in toc" :key="item.id">
              <a
                :href="`#${item.id}`"
                class="block border-s-2 py-1.5 text-small transition"
                :class="[
                  item.level === 3 ? 'ps-5' : 'ps-3',
                  activeId === item.id
                    ? '-ms-px border-brand-700 font-medium text-brand-ink'
                    : '-ms-px border-transparent text-muted hover:text-ink',
                ]"
              >
                {{ item.text }}
              </a>
            </li>
          </ul>
        </nav>
      </aside>
    </article>

    <section
      v-if="article && article.related_articles.length > 0"
      class="mt-20 border-t border-line pt-12"
      aria-labelledby="help-related-heading"
    >
      <h2 id="help-related-heading" class="text-h2 font-semibold text-ink">
        {{ t('help.relatedTitle') }}
      </h2>

      <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <router-link
          v-for="related in article.related_articles"
          :key="related.slug"
          :to="`${basePath}/articles/${related.slug}`"
          class="group rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-soft-border hover:bg-surface-2"
        >
          <h3 class="font-semibold text-ink transition group-hover:text-brand-ink">
            {{ related.title }}
          </h3>
          <p v-if="related.excerpt" class="mt-2 line-clamp-2 text-small text-muted">
            {{ related.excerpt }}
          </p>
        </router-link>
      </div>
    </section>
  </div>
</template>

<style scoped>
.rich-content :deep(h2),
.rich-content :deep(h3),
.rich-content :deep(h4) {
  font-weight: 600;
  line-height: 1.3;
  margin: 1.75em 0 0.6em;
  color: var(--text-ink);
  scroll-margin-top: 7rem;
}

.rich-content :deep(h2) {
  font-size: 1.5rem;
}

.rich-content :deep(h3) {
  font-size: 1.25rem;
}

.rich-content :deep(p) {
  margin: 0 0 1.1em;
  font-size: 1.0625rem;
  line-height: 1.8;
  color: var(--text-muted);
}

.rich-content :deep(ul),
.rich-content :deep(ol) {
  margin: 0 0 1.1em;
  padding-inline-start: 1.5em;
  color: var(--text-muted);
}

.rich-content :deep(ul) {
  list-style: disc;
}

.rich-content :deep(ol) {
  list-style: decimal;
}

.rich-content :deep(li) {
  margin: 0.35em 0;
  line-height: 1.7;
}

.rich-content :deep(blockquote) {
  border-inline-start: 3px solid var(--brand-soft-border);
  background: var(--brand-soft);
  padding: 0.75rem 1rem;
  margin: 0 0 1.1em;
  border-radius: var(--radius-lg);
  color: var(--brand-ink);
}

.rich-content :deep(a) {
  color: var(--brand-ink);
  text-decoration: underline;
  text-underline-offset: 0.15em;
}

.rich-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: var(--radius-xl);
}

.rich-content :deep(figure) {
  margin: 0 0 1.5em;
}

.rich-content :deep(figcaption) {
  margin-top: 0.6em;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--text-subtle);
  text-align: center;
}

.rich-content :deep(hr) {
  margin: 2em auto;
  border: 0;
  border-top: 1px solid var(--border-line);
  width: 40%;
}
</style>
