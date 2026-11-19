<script setup lang="ts">
import { ArrowRight } from '@/components/icons'
import { useI18n } from '@/i18n'
import HelpSearchBox from '@/components/help/HelpSearchBox.vue'
import { helpCategoryIcon } from '@/utils/helpIcons'
import type { HelpCategorySummary } from '@/types/help'

/**
 * Search-first Help Center hero.
 *
 * The box is the primary action, the category chips are the secondary path for
 * visitors who do not yet know what to type, and the copy stays short. Categories
 * come from the reader API, so the hero never advertises a topic with no
 * published guides.
 */
const props = defineProps<{
  categories: HelpCategorySummary[]
  loading?: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <section class="relative overflow-hidden border-b border-line/70">
    <div class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div
        class="absolute inset-x-0 top-0 h-[32rem] bg-gradient-to-b from-brand-100/50 to-transparent dark:from-brand-700/15"
      />
      <div class="absolute -end-24 top-16 size-72 rounded-full bg-accent-400/10 blur-3xl" />
      <div class="hero-grid absolute inset-x-0 top-0 h-[32rem] opacity-60" />
    </div>

    <div class="mx-auto max-w-4xl px-4 pt-14 pb-16 text-center sm:px-6 md:pt-20 md:pb-20 lg:pt-24">
      <span
        class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur"
        data-aos="fade-up"
      >
        <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
        {{ t('help.eyebrow') }}
      </span>

      <h1
        class="mt-6 text-[clamp(2rem,1.65rem+2.2vw,3.4rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-ink"
        data-aos="fade-up"
        data-aos-delay="60"
      >
        <span class="block">{{ t('help.hero.titleLead') }}</span>
        <span class="block text-brand-ink">{{ t('help.hero.titleAccent') }}</span>
      </h1>

      <p
        class="mx-auto mt-5 max-w-2xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted"
        data-aos="fade-up"
        data-aos-delay="120"
      >
        {{ t('help.subtitle') }}
      </p>

      <div class="mx-auto mt-8 max-w-2xl" data-aos="fade-up" data-aos-delay="180">
        <div class="rounded-2xl border border-line bg-surface p-2.5 shadow-lg">
          <HelpSearchBox size="lg" base-path="/help" />
        </div>
        <p class="mt-3 text-small text-subtle">{{ t('help.searchHint') }}</p>
      </div>

      <div v-if="loading || categories.length > 0" class="mt-9" data-aos="fade-up" data-aos-delay="220">
        <p class="text-caption font-semibold uppercase tracking-[0.14em] text-subtle">
          {{ t('help.hero.quickLabel') }}
        </p>

        <div v-if="loading" class="mt-3 flex flex-wrap justify-center gap-2">
          <span v-for="n in 5" :key="n" class="h-8 w-28 animate-pulse-soft rounded-full bg-surface-3" />
        </div>

        <div v-else class="mt-3 flex flex-wrap justify-center gap-2">
          <RouterLink
            v-for="category in props.categories.slice(0, 7)"
            :key="category.id"
            :to="`/help/categories/${category.slug}`"
            class="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-small font-medium text-ink transition hover:border-brand-soft-border hover:bg-surface-2 hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <component
              :is="helpCategoryIcon(category.icon)"
              class="size-3.5 shrink-0 text-brand-ink"
              aria-hidden="true"
            />
            {{ category.name }}
          </RouterLink>

          <RouterLink
            to="#help-categories"
            class="inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-3 py-1.5 text-small font-medium text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {{ t('help.hero.allTopics') }}
            <ArrowRight class="size-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
          </RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-grid {
  background-image:
    linear-gradient(to right, var(--border-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--border-line) 1px, transparent 1px);
  background-size: 3rem 3rem;
  mask-image: radial-gradient(ellipse 70% 60% at 50% 0%, black, transparent 75%);
}
</style>
