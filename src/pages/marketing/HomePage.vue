<script setup lang="ts">
import { computed, onMounted, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  ClipboardList,
  Clock,
  Languages,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
} from '@/components/icons'
import BaseButton from '@/components/ui/BaseButton.vue'
import HeroOrbs from '@/components/ui/HeroOrbs.vue'
import LandingFaq from '@/components/marketing/landing/LandingFaq.vue'
import LandingPhonePreview from '@/components/marketing/landing/LandingPhonePreview.vue'
import LandingPlans from '@/components/marketing/landing/LandingPlans.vue'
import { CHANNELS } from '@/components/marketing/how/channels'
import { useI18n, type MessageKey } from '@/i18n'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import { useSeo } from '@/composables/useSeo'
import { formatCurrency, formatNumber } from '@/utils/format'

/**
 * The public landing page, built from the owner-approved mockup
 * (`design-proposals/dukavo-landing-mobile.html`) and laid out for desktop in
 * the v4 web language.
 *
 * Truth rules: every capability listed is Implemented in the feature-status
 * catalogue; plans and FAQ come from the API; the Meta channels read "early
 * access"; the app preview is captioned as sample data. Exactly one lime
 * action per view (the hero CTA, repeated only in the closing band).
 */

const { t } = useI18n()
const { set: setSeo } = useSeo()
const { target: registerTarget, registrationOpen, trackRegistrationCta } = useRegistrationCta()

const ctaLabel = computed(() =>
  registrationOpen.value ? t('landing.startFree') : t('marketing.nav.registerCtaUnavailable'),
)

/** The hero title keeps its emphasis inside one translated sentence. */
const heroTitle = computed(() => {
  const [before = '', after = ''] = t('landing.heroTitle').split('{emphasis}')
  return { before, after, emphasis: t('landing.heroTitleEmphasis') }
})

const SAMPLE_CURRENCY = 'ILS'

const features: { icon: Component; title: MessageKey; body: MessageKey }[] = [
  { icon: Tag, title: 'landing.feature1Title', body: 'landing.feature1Body' },
  { icon: Boxes, title: 'landing.feature2Title', body: 'landing.feature2Body' },
  { icon: ClipboardList, title: 'landing.feature3Title', body: 'landing.feature3Body' },
  { icon: Store, title: 'landing.feature4Title', body: 'landing.feature4Body' },
  { icon: Sparkles, title: 'landing.feature5Title', body: 'landing.feature5Body' },
  { icon: Users, title: 'landing.feature6Title', body: 'landing.feature6Body' },
  { icon: BarChart3, title: 'landing.feature7Title', body: 'landing.feature7Body' },
  { icon: Languages, title: 'landing.feature8Title', body: 'landing.feature8Body' },
]

onMounted(() => {
  setSeo({
    title: t('landing.seoTitle'),
    description: t('landing.seoDescription'),
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Dukavo',
        logo: `${window.location.origin}/favicon.png`,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Dukavo',
        url: `${window.location.origin}/`,
      },
    ],
  })
})
</script>

<template>
  <div class="landing mx-auto max-w-6xl px-3 pt-3 pb-16 sm:px-6 md:pt-6">
    <!-- 1. Hero -->
    <section
      aria-labelledby="landing-hero-title"
      class="relative overflow-hidden rounded-3xl bg-hero px-5 py-8 text-on-hero sm:px-10 sm:py-12 lg:grid lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-10 lg:px-14 lg:py-16 dark:border dark:border-line"
    >
      <HeroOrbs size="lg" />
      <div class="relative z-10">
        <span class="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-on-hero/14 bg-on-hero/8 px-2.5 text-small font-medium">
          <span class="size-1.5 rounded-full bg-accent-400" aria-hidden="true" />
          {{ t('landing.heroTag') }}
        </span>
        <h1 id="landing-hero-title" class="mt-4 text-[2rem] leading-tight font-bold tracking-tight sm:text-5xl lg:text-[3.25rem]">
          {{ heroTitle.before }}<em class="text-accent-400 not-italic">{{ heroTitle.emphasis }}</em>{{ heroTitle.after }}
        </h1>
        <p class="mt-4 max-w-xl text-body-lg text-hero-muted">{{ t('landing.heroSub') }}</p>
        <div class="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
          <BaseButton
            variant="accent"
            size="lg"
            :to="registerTarget"
            class="w-full sm:w-auto"
            @click="trackRegistrationCta()"
          >
            {{ ctaLabel }}
            <ArrowRight class="size-4 rtl:-scale-x-100" aria-hidden="true" />
          </BaseButton>
          <RouterLink
            to="/login"
            class="inline-flex min-h-11 items-center justify-center rounded-xl px-3 text-small font-medium text-on-hero underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent-400"
          >
            {{ t('landing.haveAccount') }}
          </RouterLink>
        </div>
        <p class="mt-4 text-small text-hero-muted">{{ t('landing.heroFine') }}</p>
      </div>
      <div class="relative z-10 mt-10 hidden justify-center lg:mt-0 lg:flex">
        <LandingPhonePreview class="landing-phone-on-hero" />
      </div>
    </section>

    <ul class="mt-4 flex flex-col gap-2 px-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
      <li v-for="tick in ['landing.tick1', 'landing.tick2'] as const" :key="tick" class="flex items-center gap-2 text-small text-muted">
        <Check class="size-4 shrink-0 text-success-ink" aria-hidden="true" />
        {{ t(tick) }}
      </li>
    </ul>

    <div class="mt-14 space-y-16 px-1 md:mt-20 md:space-y-24">
      <!-- 2. App preview (the hero carries it on large screens) -->
      <section aria-labelledby="landing-preview-title" class="lg:hidden">
        <p class="landing-eyebrow">{{ t('landing.previewEyebrow') }}</p>
        <h2 id="landing-preview-title" class="landing-h2">{{ t('landing.previewTitle') }}</h2>
        <p class="landing-lead">{{ t('landing.previewLead') }}</p>
        <div class="mt-6 flex justify-center rounded-3xl bg-surface-2 py-8">
          <LandingPhonePreview />
        </div>
      </section>

      <!-- 3. How it works -->
      <section id="how" aria-labelledby="landing-how-title" class="scroll-mt-24">
        <p class="landing-eyebrow">{{ t('landing.howEyebrow') }}</p>
        <h2 id="landing-how-title" class="landing-h2">{{ t('landing.howTitle') }}</h2>
        <ol class="mt-8 grid gap-4 md:grid-cols-3">
          <li class="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
            <span class="grid size-8 place-items-center rounded-full bg-hero text-small font-semibold text-accent-400">1</span>
            <div>
              <h3 class="text-h4 font-semibold text-ink">{{ t('landing.step1Title') }}</h3>
              <p class="mt-1 text-small text-muted">{{ t('landing.step1Body') }}</p>
            </div>
            <div class="mt-auto flex items-center gap-3 rounded-xl bg-surface-2 p-3" aria-hidden="true">
              <span class="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand-ink"><Tag class="size-4" /></span>
              <span class="min-w-0 flex-1">
                <b class="block truncate text-small text-ink">{{ t('landing.step1Sample') }}</b>
                <small class="text-caption text-muted">{{ t('landing.step1Stock', { count: formatNumber(42) }) }}</small>
              </span>
              <b class="text-small tabular-nums text-ink">{{ formatCurrency(38, SAMPLE_CURRENCY, { decimals: 0 }) }}</b>
            </div>
          </li>
          <li class="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
            <span class="grid size-8 place-items-center rounded-full bg-hero text-small font-semibold text-accent-400">2</span>
            <div>
              <h3 class="text-h4 font-semibold text-ink">{{ t('landing.step2Title') }}</h3>
              <p class="mt-1 text-small text-muted">{{ t('landing.step2Body') }}</p>
            </div>
            <div class="mt-auto flex flex-col gap-2 rounded-xl bg-surface-2 p-3 text-small" aria-hidden="true">
              <span class="max-w-[85%] self-start rounded-2xl rounded-ss-sm border border-line bg-surface px-3 py-2 text-ink">
                {{ t('landing.step2Message') }}
              </span>
              <span class="max-w-[85%] self-end rounded-2xl rounded-se-sm bg-brand-700 px-3 py-2 text-on-brand">
                {{ t('landing.step2Reply') }}
              </span>
            </div>
          </li>
          <li class="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
            <span class="grid size-8 place-items-center rounded-full bg-hero text-small font-semibold text-accent-400">3</span>
            <div>
              <h3 class="text-h4 font-semibold text-ink">{{ t('landing.step3Title') }}</h3>
              <p class="mt-1 text-small text-muted">{{ t('landing.step3Body') }}</p>
            </div>
            <div class="mt-auto flex items-center gap-3 rounded-xl bg-surface-2 p-3" aria-hidden="true">
              <span class="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand-ink"><ShoppingBag class="size-4" /></span>
              <span class="min-w-0 flex-1">
                <b class="block text-small text-ink"><bdi dir="ltr">ORD-1043</bdi></b>
                <small class="text-caption text-muted">{{ t('landing.step3Stock', { from: formatNumber(42), to: formatNumber(40) }) }}</small>
              </span>
              <span class="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success-ink">
                <Check class="size-3.5" />{{ t('status.order.confirmed') }}
              </span>
            </div>
          </li>
        </ol>
      </section>

      <!-- 4. Features + channels -->
      <section id="features" aria-labelledby="landing-features-title" class="scroll-mt-24">
        <p class="landing-eyebrow">{{ t('landing.featuresEyebrow') }}</p>
        <h2 id="landing-features-title" class="landing-h2">{{ t('landing.featuresTitle') }}</h2>
        <p class="landing-lead">{{ t('landing.featuresLead') }}</p>
        <div class="mt-8 grid gap-4 lg:grid-cols-[1fr_20rem]">
          <ul class="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
            <li v-for="feature in features" :key="feature.title" class="flex gap-3 bg-surface p-5">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <component :is="feature.icon" class="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 class="text-body font-semibold text-ink">{{ t(feature.title) }}</h3>
                <p class="mt-1 text-small text-muted">{{ t(feature.body) }}</p>
              </div>
            </li>
          </ul>
          <div class="self-start rounded-2xl border border-line bg-surface p-5">
            <h3 class="text-body font-semibold text-ink">{{ t('landing.channelsTitle') }}</h3>
            <p class="mt-1 text-small text-muted">{{ t('landing.channelsBody') }}</p>
            <ul class="mt-4 divide-y divide-line">
              <li v-for="channel in CHANNELS" :key="channel.id" class="flex min-h-11 items-center justify-between gap-3 py-2 text-small">
                <span class="font-medium text-ink">{{ t(channel.nameKey) }}</span>
                <span
                  v-if="channel.earlyAccess"
                  class="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-caption font-medium text-warning-ink"
                >
                  <Clock class="size-3.5" aria-hidden="true" />
                  {{ t('marketing.home.channelEarlyAccess') }}
                </span>
                <span v-else class="rounded-full bg-surface-2 px-2 py-0.5 text-caption font-medium text-muted">
                  {{ t('landing.channelOwnAccount') }}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <!-- 5. Plans (API) -->
      <LandingPlans />

      <!-- 6. FAQ (API) -->
      <LandingFaq />

      <!-- 7. Closing call to action -->
      <section aria-labelledby="landing-cta-title" class="relative overflow-hidden rounded-3xl bg-hero px-6 py-10 text-center text-on-hero sm:px-10 dark:border dark:border-line">
        <HeroOrbs />
        <div class="relative z-10 mx-auto max-w-xl">
          <h2 id="landing-cta-title" class="text-h1 font-bold tracking-tight">{{ t('landing.ctaTitle') }}</h2>
          <p class="mt-3 text-body text-hero-muted">{{ t('landing.ctaBody') }}</p>
          <div class="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <BaseButton
              variant="accent"
              size="lg"
              :to="registerTarget"
              class="w-full sm:w-auto"
              @click="trackRegistrationCta()"
            >
              {{ ctaLabel }}
              <ArrowRight class="size-4 rtl:-scale-x-100" aria-hidden="true" />
            </BaseButton>
            <RouterLink
              to="/login"
              class="inline-flex min-h-11 items-center px-3 text-small font-medium text-on-hero underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent-400"
            >
              {{ t('landing.haveAccount') }}
            </RouterLink>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.landing :deep(.landing-eyebrow) {
  font-size: var(--text-small);
  font-weight: 600;
  color: var(--brand-ink);
}

.landing :deep(.landing-h2) {
  margin-top: 0.375rem;
  font-size: var(--text-h1);
  line-height: var(--text-h1--line-height);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-ink);
}

.landing :deep(.landing-lead) {
  margin-top: 0.5rem;
  max-width: 40rem;
  font-size: var(--text-body-lg);
  color: var(--text-muted);
}

/* On the dark hero the phone's own frame would vanish; give it a light rim. */
.landing-phone-on-hero :deep(.phone) {
  border-color: color-mix(in srgb, var(--text-on-hero) 14%, transparent);
}
</style>
