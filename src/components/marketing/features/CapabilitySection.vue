<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, type LucideIcon } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { MarketingFeature } from '@/types/marketing'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import CapabilityItem from './CapabilityItem.vue'
import FeatureStatusBadge from './FeatureStatusBadge.vue'
import { featureIcon } from './icons'
import { useFeatureCopy } from './useFeatureCopy'

/**
 * One capability area.
 *
 * Four layouts rotate across the eight areas — split, rows, divided panels and
 * a highlighted-lead feature — so the page never becomes eight identical card
 * grids. What stays constant is the reading order: area context, then each
 * capability's title, value sentence, status and technical note.
 */
const props = defineProps<{
  sectionId: string
  title: string
  body: string
  icon: LucideIcon
  features: MarketingFeature[]
  index: number
  total: number
}>()

const { t } = useI18n()
const { featureName, featureDescription } = useFeatureCopy()

type Layout = 'split' | 'rows' | 'panels' | 'feature'

const LAYOUT_ORDER: Layout[] = ['split', 'rows', 'panels', 'feature', 'split', 'rows', 'panels', 'split']

const layout = computed<Layout>(() => LAYOUT_ORDER[props.index % LAYOUT_ORDER.length] ?? 'split')

const headingId = computed(() => `${props.sectionId}-heading`)

/** The lead card only exists for the highlighted layout; rows use the rest. */
const lead = computed(() => (layout.value === 'feature' ? (props.features[0] ?? null) : null))
const rest = computed(() =>
  layout.value === 'feature' ? props.features.slice(1) : props.features,
)
</script>

<template>
  <section :id="sectionId" class="scroll-mt-36" :aria-labelledby="headingId">
    <!-- split: sticky context beside a two-up capability grid -->
    <div
      v-if="layout === 'split'"
      class="grid gap-8 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-14"
    >
      <header class="lg:sticky lg:top-36 lg:self-start">
        <p class="flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.14em] text-brand-ink">
          <component :is="icon" class="size-4" aria-hidden="true" />
          {{ t('marketing.features.categoryProgress', { current: index + 1, total }) }}
        </p>
        <h2 :id="headingId" class="mt-3 text-h1 font-semibold tracking-tight text-ink">
          {{ title }}
        </h2>
        <p class="mt-3 max-w-md text-body leading-relaxed text-muted">{{ body }}</p>
        <BaseBadge tone="neutral" size="sm" class="mt-5">
          {{ t('marketing.features.capabilitiesCount', { count: features.length }) }}
        </BaseBadge>
      </header>

      <div class="grid gap-4 sm:grid-cols-2">
        <CapabilityItem
          v-for="(feature, position) in features"
          :key="feature.slug"
          :feature="feature"
          :icon="featureIcon(feature)"
          variant="card"
          :delay="position * 50"
        />
      </div>
    </div>

    <!-- rows: a divided list under a single editorial header -->
    <div v-else-if="layout === 'rows'">
      <header class="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div class="max-w-2xl">
          <p class="flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.14em] text-brand-ink">
            <component :is="icon" class="size-4" aria-hidden="true" />
            {{ t('marketing.features.categoryProgress', { current: index + 1, total }) }}
          </p>
          <h2 :id="headingId" class="mt-3 text-h1 font-semibold tracking-tight text-ink">
            {{ title }}
          </h2>
          <p class="mt-3 text-body leading-relaxed text-muted">{{ body }}</p>
        </div>
        <BaseBadge tone="neutral" size="sm">
          {{ t('marketing.features.capabilitiesCount', { count: features.length }) }}
        </BaseBadge>
      </header>

      <div class="divide-y divide-line">
        <CapabilityItem
          v-for="(feature, position) in features"
          :key="feature.slug"
          :feature="feature"
          :icon="featureIcon(feature)"
          variant="row"
          :delay="position * 45"
        />
      </div>
    </div>

    <!-- panels: centred header, then a borderless divided grid -->
    <div v-else-if="layout === 'panels'">
      <header class="mx-auto max-w-2xl text-center">
        <p class="inline-flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.14em] text-brand-ink">
          <component :is="icon" class="size-4" aria-hidden="true" />
          {{ t('marketing.features.categoryProgress', { current: index + 1, total }) }}
        </p>
        <h2 :id="headingId" class="mt-3 text-h1 font-semibold tracking-tight text-ink">
          {{ title }}
        </h2>
        <p class="mt-3 text-body leading-relaxed text-muted">{{ body }}</p>
        <BaseBadge tone="neutral" size="sm" class="mt-5">
          {{ t('marketing.features.capabilitiesCount', { count: features.length }) }}
        </BaseBadge>
      </header>

      <div
        class="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3"
      >
        <CapabilityItem
          v-for="(feature, position) in features"
          :key="feature.slug"
          :feature="feature"
          :icon="featureIcon(feature)"
          variant="panel"
          :delay="position * 45"
        />
      </div>
    </div>

    <!-- feature: one highlighted capability beside its supporting rows -->
    <div v-else>
      <header class="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div class="max-w-2xl">
          <p class="flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.14em] text-brand-ink">
            <component :is="icon" class="size-4" aria-hidden="true" />
            {{ t('marketing.features.categoryProgress', { current: index + 1, total }) }}
          </p>
          <h2 :id="headingId" class="mt-3 text-h1 font-semibold tracking-tight text-ink">
            {{ title }}
          </h2>
          <p class="mt-3 text-body leading-relaxed text-muted">{{ body }}</p>
        </div>
        <BaseBadge tone="neutral" size="sm">
          {{ t('marketing.features.capabilitiesCount', { count: features.length }) }}
        </BaseBadge>
      </header>

      <div class="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <article
          v-if="lead"
          class="relative overflow-hidden rounded-2xl border border-brand-soft-border bg-gradient-to-br from-brand-soft via-surface to-surface p-6 md:p-7"
          data-aos="fade-up"
        >
          <div
            class="pointer-events-none absolute -end-10 -top-14 size-44 rounded-full bg-accent-400/10 blur-2xl"
            aria-hidden="true"
          />
          <div class="relative flex items-start justify-between gap-3">
            <span class="grid size-11 place-items-center rounded-xl bg-surface text-brand-ink ring-1 ring-brand-ring">
              <component :is="featureIcon(lead)" class="size-5" aria-hidden="true" />
            </span>
            <FeatureStatusBadge :feature="lead" size="md" />
          </div>

          <h3 class="relative mt-4 text-h2 font-semibold tracking-tight text-ink">
            {{ featureName(lead) }}
          </h3>
          <p class="relative mt-2 max-w-lg text-body leading-relaxed text-muted">
            {{ featureDescription(lead) }}
          </p>

          <p
            v-if="lead.note"
            class="relative mt-4 flex items-start gap-1.5 border-t border-brand-soft-border/70 pt-3 text-caption leading-relaxed text-subtle"
          >
            <span class="mt-0.5 size-1.5 shrink-0 rounded-full bg-brand-ink" aria-hidden="true" />
            <span>{{ lead.note }}</span>
          </p>

          <p
            class="relative mt-5 inline-flex items-center gap-1.5 rounded-full border border-brand-soft-border bg-surface/80 px-3 py-1 text-caption font-medium text-brand-ink"
          >
            <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
            {{ t('marketing.features.statApproval') }}
          </p>
        </article>

        <div class="divide-y divide-line rounded-2xl border border-line bg-surface px-5 sm:px-6">
          <CapabilityItem
            v-for="(feature, position) in rest"
            :key="feature.slug"
            :feature="feature"
            :icon="featureIcon(feature)"
            variant="row"
            :delay="position * 45"
          />
        </div>
      </div>
    </div>
  </section>
</template>
