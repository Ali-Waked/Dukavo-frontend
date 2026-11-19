<script setup lang="ts">
import { Check } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import BaseButton from '@/components/ui/BaseButton.vue'
import WaveUnderline from '@/components/motion/WaveUnderline.vue'
import HowHeroVisual from './HowHeroVisual.vue'

/**
 * The page's opening statement.
 *
 * The headline names the two ends of the journey, the visual in the next
 * column shows the same journey as one connected product surface, and the
 * actions follow the server's registration state: the primary button uses the
 * label from `useRegistrationCta`, and the secondary one is the capability
 * catalogue.
 */
const { t } = useI18n()
const { target: ctaTarget, labelKey: ctaLabelKey } = useRegistrationCta()

const TICKS: MessageKey[] = [
  'marketing.home.tickArabic',
  'marketing.home.tickWhatsapp',
  'marketing.home.tickTeam',
]
</script>

<template>
  <section class="relative overflow-hidden border-b border-line/70">
    <div class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div class="absolute inset-x-0 top-0 h-[30rem] bg-gradient-to-b from-brand-100/50 to-transparent dark:from-brand-700/15" />
      <div class="absolute -end-24 top-24 size-72 rounded-full bg-accent-400/10 blur-3xl" />
      <div class="absolute -start-24 bottom-0 size-72 rounded-full bg-brand-200/20 blur-3xl dark:bg-brand-700/10" />
      <div class="hero-grid absolute inset-x-0 top-0 h-[30rem] opacity-60" />
    </div>

    <div class="mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-20 lg:px-8 lg:pt-24 lg:pb-24">
      <div class="grid items-center gap-14 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12">
        <div class="min-w-0 text-start">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur"
            data-aos="fade-up"
          >
            <span class="relative flex size-2">
              <span class="absolute inline-flex size-full animate-ping rounded-full bg-brand-700 opacity-40" />
              <span class="relative inline-flex size-2 rounded-full bg-brand-700" />
            </span>
            {{ t('marketing.how.eyebrow') }}
          </span>

          <h1
            class="mt-6 text-[clamp(1.85rem,1.55rem+2.3vw,3.5rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-ink"
            data-aos="fade-up"
            data-aos-delay="60"
          >
            <span class="block">{{ t('marketing.how.titleLead') }}</span>
            <span class="mt-1 block text-brand-ink">
              <WaveUnderline :delay="900">{{ t('marketing.how.titleAccent') }}</WaveUnderline>
            </span>
          </h1>

          <p
            class="mt-6 max-w-xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="120"
          >
            {{ t('marketing.how.heroBody') }}
          </p>

          <div
            class="mt-8 flex flex-wrap items-center gap-3"
            data-aos="fade-up"
            data-aos-delay="180"
          >
            <BaseButton size="lg" :to="ctaTarget">{{ t(ctaLabelKey) }}</BaseButton>
            <BaseButton size="lg" variant="secondary" to="/features">
              {{ t('marketing.nav.features') }}
            </BaseButton>
          </div>

          <ul
            class="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2.5"
            data-aos="fade-up"
            data-aos-delay="240"
          >
            <li
              v-for="tick in TICKS"
              :key="tick"
              class="flex items-center gap-1.5 text-small text-muted"
            >
              <Check class="size-4 shrink-0 text-success" aria-hidden="true" />
              {{ t(tick) }}
            </li>
          </ul>
        </div>

        <div class="min-w-0" data-aos="fade-up" data-aos-delay="140">
          <HowHeroVisual />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* A faint technical grid gives the hero depth without adding a colour. */
.hero-grid {
  background-image:
    linear-gradient(to right, var(--border-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--border-line) 1px, transparent 1px);
  background-size: 3rem 3rem;
  mask-image: radial-gradient(ellipse 70% 60% at 50% 0%, black, transparent 75%);
}
</style>
