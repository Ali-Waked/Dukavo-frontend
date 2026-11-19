<script setup lang="ts">
import { computed } from 'vue'
import { Newspaper } from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseButton from '@/components/ui/BaseButton.vue'
import BlogCover from '@/components/marketing/BlogCover.vue'
import type { NewsletterSummary } from '@/types/marketing'
import { formatDate } from '@/utils/format'
import { localizedNewsletterExcerpt, localizedNewsletterTitle } from '@/utils/localizedContent'

/**
 * Editorial hero for the writing archive.
 *
 * Discovery first: the headline names what the writing is about, the primary
 * action goes straight to the archive, and the visual is the newest published
 * edition — real cover, real title, real date. While the archive is loading or
 * empty, the composition becomes a labelled editorial plate rather than an
 * invented article.
 */
const props = defineProps<{
  featured: NewsletterSummary | null
  loading?: boolean
}>()

const { t, locale } = useI18n()

const featuredTitle = computed(() =>
  props.featured ? localizedNewsletterTitle(props.featured, locale.value) : '',
)
const featuredExcerpt = computed(() =>
  props.featured ? localizedNewsletterExcerpt(props.featured, locale.value) : '',
)
const publishedOn = computed(() =>
  props.featured?.published_at ? formatDate(props.featured.published_at) : '',
)
</script>

<template>
  <section class="relative overflow-hidden border-b border-line/70">
    <div class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div
        class="absolute inset-x-0 top-0 h-[30rem] bg-gradient-to-b from-brand-100/45 to-transparent dark:from-brand-700/15"
      />
      <div class="absolute -end-24 top-16 size-72 rounded-full bg-accent-400/10 blur-3xl" />
    </div>

    <div class="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-20 lg:px-8 lg:pt-24">
      <div class="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] lg:gap-16">
        <div class="min-w-0 text-start">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur"
            data-aos="fade-up"
          >
            <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
            {{ t('blog.eyebrow') }}
          </span>

          <h1
            class="mt-6 text-[clamp(2rem,1.65rem+2.4vw,3.75rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-ink"
            data-aos="fade-up"
            data-aos-delay="60"
          >
            <span class="block">{{ t('blog.hero.titleLead') }}</span>
            <span class="block text-brand-ink">{{ t('blog.hero.titleAccent') }}</span>
          </h1>

          <p
            class="mt-6 max-w-xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="120"
          >
            {{ t('blog.subtitle') }}
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-3" data-aos="fade-up" data-aos-delay="180">
            <BaseButton size="lg" to="#archive">{{ t('blog.hero.archiveCta') }}</BaseButton>
            <BaseButton size="lg" variant="secondary" to="/features">
              {{ t('marketing.nav.features') }}
            </BaseButton>
          </div>
        </div>

        <div class="min-w-0" data-aos="fade-up" data-aos-delay="140">
          <div class="relative mx-auto w-full max-w-[34rem]">
            <div
              class="pointer-events-none absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-brand-100/60 via-transparent to-accent-400/10 blur-2xl"
              aria-hidden="true"
            />

            <div class="relative overflow-hidden rounded-2xl border border-line bg-surface p-2.5 shadow-lg">
              <RouterLink
                v-if="featured"
                :to="{ name: 'marketing.blog.article', params: { slug: featured.slug } }"
                class="group block overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <div class="aspect-[16/9] overflow-hidden rounded-lg bg-inset">
                  <BlogCover
                    :src="featured.cover_image_url"
                    :alt="featuredTitle"
                    :label="t('blog.edition')"
                    loading="eager"
                    img-class="transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>

                <div class="p-3 pt-4">
                  <p class="text-caption font-semibold uppercase tracking-[0.14em] text-brand-ink">
                    {{ t('blog.hero.latestLabel') }}
                  </p>
                  <h2 class="mt-1.5 text-h3 font-semibold text-ink transition-colors group-hover:text-brand-ink">
                    {{ featuredTitle }}
                  </h2>
                  <p v-if="featuredExcerpt" class="clamp-2 mt-1.5 text-small leading-relaxed text-muted">
                    {{ featuredExcerpt }}
                  </p>
                  <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-caption text-subtle">
                    <span>{{ publishedOn }}</span>
                    <span v-if="featured.reading_minutes > 0">
                      {{ t('blog.readingTime', { minutes: featured.reading_minutes }) }}
                    </span>
                  </div>
                </div>
              </RouterLink>

              <div
                v-else
                class="grid min-h-64 place-items-center rounded-xl bg-gradient-to-br from-brand-100 via-surface-2 to-accent-400/10 p-8 text-center dark:from-brand-700/30 dark:via-surface-2 dark:to-accent-400/10"
              >
                <div>
                  <Newspaper class="mx-auto size-8 text-brand-ink" aria-hidden="true" />
                  <p class="mt-3 text-h4 font-semibold text-ink">
                    {{ loading ? t('state.loading') : t('blog.hero.visualEmpty') }}
                  </p>
                  <p class="mt-1 text-small text-muted">{{ t('blog.hero.visualCaption') }}</p>
                </div>
              </div>
            </div>

            <div
              class="absolute -bottom-4 -start-3 hidden items-center gap-1.5 rounded-full border border-line bg-surface/95 px-3 py-1.5 text-caption font-medium text-muted shadow-md backdrop-blur sm:inline-flex"
            >
              <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
              {{ t('blog.hero.editorialLabel') }}
            </div>

            <p class="mt-7 flex items-start justify-center gap-1.5 text-center text-caption text-muted sm:mt-8">
              <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />
              {{ t('blog.hero.visualCaption') }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
