<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Clock } from '@/components/icons'
import BlogCover from '@/components/marketing/BlogCover.vue'
import { useI18n } from '@/i18n'
import type { NewsletterSummary } from '@/types/marketing'
import { formatDate } from '@/utils/format'
import { contentDirection, localizedNewsletterExcerpt, localizedNewsletterTitle } from '@/utils/localizedContent'

const props = withDefaults(
  defineProps<{
    edition: NewsletterSummary
    featured?: boolean
  }>(),
  { featured: false },
)

const { t, locale, dir } = useI18n()

const href = computed(() => ({
  name: 'marketing.blog.article',
  params: { slug: props.edition.slug },
}))

const title = computed(() => localizedNewsletterTitle(props.edition, locale.value))
const excerpt = computed(() => localizedNewsletterExcerpt(props.edition, locale.value))
const contentDir = computed(() => contentDirection(props.edition.locale, dir.value))
</script>

<template>
  <RouterLink
    :to="href"
    :dir="contentDir"
    class="surface group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    :class="featured ? 'md:grid md:grid-cols-2' : ''"
  >
    <div
      class="overflow-hidden bg-inset"
      :class="featured ? 'aspect-[16/10] md:aspect-auto md:h-full' : 'aspect-video'"
    >
      <BlogCover
        :src="edition.cover_image_url"
        :alt="title"
        :label="t('blog.edition')"
        img-class="transition duration-500 group-hover:scale-[1.03]"
      />
    </div>

    <div class="flex flex-1 flex-col gap-3 p-5 text-start md:p-6">
      <div class="flex flex-wrap items-center gap-2 text-caption text-subtle">
        <time v-if="edition.published_at" :datetime="edition.published_at">
          {{ formatDate(edition.published_at) }}
        </time>
        <span class="size-1 rounded-full bg-line-strong" aria-hidden="true" />
        <span class="inline-flex items-center gap-1">
          <Clock class="size-3.5" aria-hidden="true" />
          {{ t('blog.readingTime', { minutes: edition.reading_minutes ?? 1 }) }}
        </span>
      </div>

      <h3
        class="font-semibold text-ink"
        :class="featured ? 'text-h2' : 'line-clamp-2 text-h4'"
      >
        {{ title }}
      </h3>

      <p
        v-if="excerpt"
        class="text-sm leading-relaxed text-muted"
        :class="featured ? 'line-clamp-4' : 'line-clamp-3'"
      >
        {{ excerpt }}
      </p>

      <span class="mt-auto inline-flex items-center gap-1.5 pt-1 text-small font-medium text-brand-ink group-hover:underline">
        {{ t('blog.readMore') }}
        <ArrowRight class="size-4 rtl:-scale-x-100" aria-hidden="true" />
      </span>
    </div>
  </RouterLink>
</template>
