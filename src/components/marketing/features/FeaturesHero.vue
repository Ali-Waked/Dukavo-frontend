<script setup lang="ts">
import { Boxes, MessageCircle, ShoppingCart, TrendingUp } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useInView } from '@/composables/useInView'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import BaseButton from '@/components/ui/BaseButton.vue'
import HeroBackdrop from '@/components/marketing/HeroBackdrop.vue'
import dashboardPreview from '@/assets/images/dashboard-preview.png'

/**
 * The capability page's opening statement.
 *
 * The visual is evidence, not decoration: the only genuine product screenshot
 * in the repository sits in a labelled workspace frame, with four capability
 * chips naming the areas it connects. The chips are clearly illustrative; the
 * screenshot is real. Metrics are passed in from the API so the numbers can
 * never drift from the catalogue below.
 */
const props = defineProps<{
  availableCount: number
  channelCount: number
  areaCount: number
  loading?: boolean
}>()

const { t } = useI18n()
const { target: ctaTarget, labelKey: ctaLabelKey } = useRegistrationCta()
const { el, inView } = useInView<HTMLDivElement>({ threshold: 0.1 })

const chips = [
  { icon: Boxes, key: 'marketing.features.hero.chipCatalogue' },
  { icon: MessageCircle, key: 'marketing.features.hero.chipConversations' },
  { icon: ShoppingCart, key: 'marketing.features.hero.chipOrders' },
  { icon: TrendingUp, key: 'marketing.features.hero.chipInsights' },
] as const

const metrics = [
  { value: () => (props.loading ? '—' : String(props.availableCount)), key: 'marketing.features.statCapabilities' },
  { value: () => (props.loading ? '—' : String(props.channelCount)), key: 'marketing.features.statChannels' },
  { value: () => (props.loading ? '—' : String(props.areaCount)), key: 'marketing.features.statAreas' },
  { value: () => (props.loading ? '—' : '100%'), key: 'marketing.features.statApproval' },
] as const
</script>

<template>
  <section class="relative overflow-hidden border-b border-line/70">
    <HeroBackdrop
      :show-gradient="true"
      gradient-class="absolute inset-x-0 top-0 h-[34rem] bg-gradient-to-b from-brand-100/50 to-transparent dark:from-brand-700/15"
      :show-grid="true"
      grid-class="hero-grid absolute inset-x-0 top-0 h-[34rem] opacity-60"
      :circles="[
        { class: 'absolute -end-28 top-24 size-80 rounded-full bg-accent-400/10 blur-3xl', duration: 30, delay: -6, breathe: 1.07 },
        { class: 'absolute -start-28 bottom-0 size-80 rounded-full bg-brand-200/25 blur-3xl dark:bg-brand-700/10', duration: 36, delay: -20, breathe: 1.05 },
      ]"
    />

    <div
      class="mx-auto max-w-7xl px-4 pt-14 pb-12 sm:px-6 md:pt-20 md:pb-16 lg:px-8 lg:pt-24"
    >
      <div
        class="grid items-center gap-12 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:gap-14"
      >
        <div class="min-w-0 text-start">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur"
            data-aos="fade-up"
          >
            <span class="relative flex size-2">
              <span class="absolute inline-flex size-full animate-ping rounded-full bg-brand-700 opacity-40" />
              <span class="relative inline-flex size-2 rounded-full bg-brand-700" />
            </span>
            {{ t('marketing.features.eyebrow') }}
          </span>

          <h1
            class="mt-6 text-[clamp(2rem,1.65rem+2.4vw,3.75rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-ink"
            data-aos="fade-up"
            data-aos-delay="60"
          >
            {{ t('marketing.features.title') }}
          </h1>

          <p
            class="mt-6 max-w-xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="120"
          >
            {{ t('marketing.features.heroBody') }}
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-3" data-aos="fade-up" data-aos-delay="180">
            <BaseButton size="lg" :to="ctaTarget">{{ t(ctaLabelKey) }}</BaseButton>
            <BaseButton size="lg" variant="secondary" to="/how-it-works">
              {{ t('marketing.features.seeWorkflow') }}
            </BaseButton>
          </div>
        </div>

        <div class="min-w-0" data-aos="fade-up" data-aos-delay="140">
          <div
            ref="el"
            class="hero-visual relative mx-auto w-full max-w-[38rem]"
            :class="{ 'is-visible': inView }"
          >
            <div class="relative">
              <div
                class="pointer-events-none absolute -inset-5 rounded-[2.25rem] bg-gradient-to-br from-brand-100/60 via-transparent to-accent-400/10 blur-2xl"
                aria-hidden="true"
              />

              <div
                class="hero-reveal relative overflow-hidden rounded-[1.5rem] border border-line bg-surface p-2 shadow-xl"
                style="--d: 80ms"
              >
                <div class="flex items-center justify-between gap-2 px-2 pt-1 pb-2">
                  <span class="flex items-center gap-1.5" aria-hidden="true">
                    <span class="size-2 rounded-full bg-danger/60" />
                    <span class="size-2 rounded-full bg-warning/60" />
                    <span class="size-2 rounded-full bg-success/60" />
                  </span>
                  <span class="truncate text-caption text-muted">
                    {{ t('marketing.features.hero.visualLabel') }}
                  </span>
                  <span class="shrink-0 text-caption text-subtle">
                    {{ t('marketing.features.eyebrow') }}
                  </span>
                </div>

                <img
                  :src="dashboardPreview"
                  :alt="t('marketing.features.hero.visualLabel')"
                  width="1200"
                  height="800"
                  loading="eager"
                  fetchpriority="high"
                  decoding="async"
                  class="w-full rounded-xl border border-line"
                />

                <!-- Small-screen summary of the illustrative chips. -->
                <div class="mt-2 grid grid-cols-2 gap-1.5 lg:hidden">
                  <div
                    v-for="chip in chips"
                    :key="chip.key"
                    class="flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-2 py-1.5"
                  >
                    <component :is="chip.icon" class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                    <span class="truncate text-caption font-medium text-ink">{{ t(chip.key) }}</span>
                  </div>
                </div>
              </div>

              <!-- Illustrative capability chips around the real screenshot. -->
              <div
                class="hero-reveal absolute -start-7 top-16 z-20 hidden lg:block"
                style="--d: 520ms"
              >
                <div
                  class="hero-float flex items-center gap-2 rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-lg backdrop-blur"
                >
                  <span class="grid size-7 place-items-center rounded-md bg-brand-soft text-brand-ink">
                    <Boxes class="size-3.5" aria-hidden="true" />
                  </span>
                  <span class="text-caption font-medium text-ink">
                    {{ t('marketing.features.hero.chipCatalogue') }}
                  </span>
                </div>
              </div>

              <div
                class="hero-reveal absolute -end-6 top-8 z-20 hidden lg:block"
                style="--d: 620ms"
              >
                <div
                  class="hero-float flex items-center gap-2 rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-lg backdrop-blur"
                  style="animation-delay: -2.2s"
                >
                  <span class="grid size-7 place-items-center rounded-md bg-brand-soft text-brand-ink">
                    <MessageCircle class="size-3.5" aria-hidden="true" />
                  </span>
                  <span class="text-caption font-medium text-ink">
                    {{ t('marketing.features.hero.chipConversations') }}
                  </span>
                </div>
              </div>

              <div
                class="hero-reveal absolute -start-5 bottom-14 z-20 hidden lg:block"
                style="--d: 720ms"
              >
                <div
                  class="hero-float flex items-center gap-2 rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-lg backdrop-blur"
                  style="animation-delay: -4.4s"
                >
                  <span class="grid size-7 place-items-center rounded-md bg-accent-soft text-accent-ink">
                    <ShoppingCart class="size-3.5" aria-hidden="true" />
                  </span>
                  <span class="text-caption font-medium text-ink">
                    {{ t('marketing.features.hero.chipOrders') }}
                  </span>
                </div>
              </div>

              <div
                class="hero-reveal absolute -end-5 bottom-24 z-20 hidden lg:block"
                style="--d: 820ms"
              >
                <div
                  class="hero-float flex items-center gap-2 rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-lg backdrop-blur"
                  style="animation-delay: -1.2s"
                >
                  <span class="grid size-7 place-items-center rounded-md bg-brand-soft text-brand-ink">
                    <TrendingUp class="size-3.5" aria-hidden="true" />
                  </span>
                  <span class="text-caption font-medium text-ink">
                    {{ t('marketing.features.hero.chipInsights') }}
                  </span>
                </div>
              </div>
            </div>

            <p class="mt-6 flex items-start justify-center gap-1.5 text-center text-caption text-muted lg:mt-8">
              <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />
              {{ t('marketing.features.hero.visualCaption') }}
            </p>
          </div>
        </div>
      </div>

      <!-- Metrics: compact figures, read from the live catalogue. -->
      <dl
        class="mt-12 grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface/70 backdrop-blur sm:grid-cols-4 sm:divide-y-0"
        data-aos="fade-up"
        data-aos-delay="100"
      >
        <div v-for="metric in metrics" :key="metric.key" class="px-5 py-5">
          <dd class="metric text-h1 font-semibold text-ink">{{ metric.value() }}</dd>
          <dt class="mt-1 text-caption leading-relaxed text-muted">{{ t(metric.key) }}</dt>
        </div>
      </dl>
      <p class="mt-3 text-caption text-subtle">{{ t('marketing.features.hero.metricNote') }}</p>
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

.hero-reveal {
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 0.7s var(--ease-out-quart),
    transform 0.7s var(--ease-out-quart);
  transition-delay: var(--d, 0ms);
}

.hero-visual.is-visible .hero-reveal {
  opacity: 1;
  transform: none;
}

.hero-float {
  animation: hero-float 7s ease-in-out infinite;
}

@keyframes hero-float {
  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-5px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-reveal {
    opacity: 1;
    transform: none;
    transition: none;
  }

  .hero-float {
    animation: none;
  }
}
</style>
