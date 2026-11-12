<script setup lang="ts">
import { computed } from 'vue'
import { Clock, Eye } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { HelpArticleSummary } from '@/types/help'

/**
 * A Help Center article summary card.
 *
 * Purely presentational: the parent decides where it links (`basePath`) and
 * how wide it sits, because the same card serves the marketing Help Center
 * and the signed-in support surface. The server already resolved the copy to
 * the reader's language.
 */

const props = withDefaults(
  defineProps<{
    article: HelpArticleSummary
    /** Route base for the link, e.g. `/help` or `/support`. */
    basePath?: string
    featured?: boolean
  }>(),
  {
    basePath: '/help',
    featured: false,
  },
)

const { t } = useI18n()

const href = computed(() => `${props.basePath}/articles/${props.article.localized_slug}`)
</script>

<template>
  <router-link
    :to="href"
    class="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-soft-border hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
    :class="featured ? 'sm:p-6' : undefined"
  >
    <p v-if="article.category" class="text-caption font-semibold uppercase tracking-wide text-brand-ink">
      {{ article.category.name }}
    </p>

    <h3
      class="mt-2 font-semibold text-ink transition group-hover:text-brand-ink"
      :class="featured ? 'text-h4' : 'text-base'"
    >
      {{ article.title }}
    </h3>

    <p v-if="article.excerpt" class="mt-2 line-clamp-2 text-small text-muted">
      {{ article.excerpt }}
    </p>

    <div class="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-small text-subtle">
      <span class="inline-flex items-center gap-1.5">
        <Clock class="size-3.5" aria-hidden="true" />
        {{ t('help.readingTime', { minutes: article.reading_minutes }) }}
      </span>
      <span class="inline-flex items-center gap-1.5">
        <Eye class="size-3.5" aria-hidden="true" />
        {{ t('help.views', { count: article.view_count }) }}
      </span>
    </div>
  </router-link>
</template>
