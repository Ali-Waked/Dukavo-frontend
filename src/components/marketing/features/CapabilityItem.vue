<script setup lang="ts">
import { CheckCircle2, Info, type LucideIcon } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { MarketingFeature } from '@/types/marketing'
import FeatureStatusBadge from './FeatureStatusBadge.vue'
import { useFeatureCopy } from './useFeatureCopy'

/**
 * One capability.
 *
 * Three visual weights — card, row and panel — so the eight areas do not all
 * read as the same card grid, while the internal hierarchy stays identical:
 * icon, title, value sentence, status, then the technical note. The note is
 * secondary but never hidden, because it is the difference between "available"
 * and "available once you connect a provider".
 */
const props = withDefaults(
  defineProps<{
    feature: MarketingFeature
    icon: LucideIcon
    variant?: 'card' | 'row' | 'panel'
    delay?: number
  }>(),
  { variant: 'card', delay: 0 },
)

const { t } = useI18n()
const { featureName, featureDescription } = useFeatureCopy()
</script>

<template>
  <article
    v-if="variant === 'card'"
    class="group flex h-full flex-col rounded-xl border border-line bg-surface p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-soft-border hover:shadow-sm"
    data-aos="fade-up"
    :data-aos-delay="delay"
  >
    <div class="flex items-start justify-between gap-3">
      <span
        class="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink ring-1 ring-brand-ring"
      >
        <component :is="icon" class="size-5" aria-hidden="true" />
      </span>
      <FeatureStatusBadge :feature="feature" />
    </div>

    <h3 class="mt-3.5 text-h4 font-semibold text-ink">{{ featureName(feature) }}</h3>
    <p class="mt-1.5 text-small leading-relaxed text-muted">{{ featureDescription(feature) }}</p>

    <div class="mt-auto pt-4">
      <p
        v-if="feature.note"
        class="flex items-start gap-1.5 border-t border-line pt-3 text-caption leading-relaxed text-subtle"
      >
        <Info class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{{ feature.note }}</span>
      </p>
      <p v-else class="flex items-center gap-1.5 border-t border-line pt-3 text-caption text-subtle">
        <CheckCircle2 class="size-3.5 shrink-0 text-success" aria-hidden="true" />
        {{ t('marketing.features.noNote') }}
      </p>
    </div>
  </article>

  <article
    v-else-if="variant === 'row'"
    class="group flex items-start gap-3.5 py-5 first:pt-0 last:pb-0 sm:gap-4"
    data-aos="fade-up"
    :data-aos-delay="delay"
  >
    <span
      class="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink ring-1 ring-brand-ring"
    >
      <component :is="icon" class="size-5" aria-hidden="true" />
    </span>

    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <h3 class="text-h4 font-semibold text-ink">{{ featureName(feature) }}</h3>
        <FeatureStatusBadge :feature="feature" />
      </div>
      <p class="mt-1 text-small leading-relaxed text-muted">{{ featureDescription(feature) }}</p>
      <p
        v-if="feature.note"
        class="mt-2 flex items-start gap-1.5 text-caption leading-relaxed text-subtle"
      >
        <Info class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{{ feature.note }}</span>
      </p>
    </div>
  </article>

  <article
    v-else
    class="group flex h-full flex-col bg-surface p-5 transition-colors duration-200 hover:bg-surface-2/70"
    data-aos="fade-up"
    :data-aos-delay="delay"
  >
    <div class="flex items-start justify-between gap-3">
      <span class="text-brand-ink">
        <component :is="icon" class="size-5" aria-hidden="true" />
      </span>
      <FeatureStatusBadge :feature="feature" />
    </div>

    <h3 class="mt-3 text-h4 font-semibold text-ink">{{ featureName(feature) }}</h3>
    <p class="mt-1.5 text-small leading-relaxed text-muted">{{ featureDescription(feature) }}</p>

    <p
      v-if="feature.note"
      class="mt-4 flex items-start gap-1.5 border-t border-line pt-3 text-caption leading-relaxed text-subtle"
    >
      <Info class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ feature.note }}</span>
    </p>
    <p
      v-else
      class="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-caption text-subtle"
    >
      <CheckCircle2 class="size-3.5 shrink-0 text-success" aria-hidden="true" />
      {{ t('marketing.features.noNote') }}
    </p>
  </article>
</template>
