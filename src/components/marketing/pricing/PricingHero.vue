<script setup lang="ts">
import { CheckCircle2, CircleMinus, Clock, Settings, ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import BaseButton from '@/components/ui/BaseButton.vue'

/**
 * Pricing hero: clarity before comparison.
 *
 * The right column is not a fake price table. It states the honest early-access
 * position — every plan carries the same capability set today — and counts the
 * live catalogue into available / after-setup / partial / planned. A visitor
 * can see exactly what "pricing" buys before opening a single plan card.
 */
const props = defineProps<{
  availableCount: number
  setupCount: number
  partialCount: number
  plannedCount: number
  loading?: boolean
}>()

const { t } = useI18n()
const { target: ctaTarget, labelKey: ctaLabelKey, registrationOpen } = useRegistrationCta()

const rows = [
  { icon: CheckCircle2, label: 'pricing.hero.availableNow', tone: 'text-success', value: () => props.availableCount },
  { icon: Settings, label: 'pricing.hero.afterSetup', tone: 'text-brand-ink', value: () => props.setupCount },
  { icon: CircleMinus, label: 'pricing.hero.partial', tone: 'text-warning-ink', value: () => props.partialCount },
  { icon: Clock, label: 'pricing.hero.planned', tone: 'text-info-ink', value: () => props.plannedCount },
] as const
</script>

<template>
  <section class="relative overflow-hidden border-b border-line/70">
    <div class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div
        class="absolute inset-x-0 top-0 h-[30rem] bg-gradient-to-b from-brand-100/50 to-transparent dark:from-brand-700/15"
      />
      <div class="absolute -end-24 top-20 size-72 rounded-full bg-accent-400/10 blur-3xl" />
      <div class="hero-grid absolute inset-x-0 top-0 h-[30rem] opacity-60" />
    </div>

    <div class="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-20 lg:px-8 lg:pt-24">
      <div class="grid items-center gap-12 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-14">
        <div class="min-w-0 text-start">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur"
            data-aos="fade-up"
          >
            <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
            {{ t('pricing.eyebrow') }}
          </span>

          <h1
            class="mt-6 text-[clamp(2rem,1.65rem+2.4vw,3.75rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-ink"
            data-aos="fade-up"
            data-aos-delay="60"
          >
            {{ t('pricing.title') }}
          </h1>

          <p
            class="mt-6 max-w-xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="120"
          >
            {{ t('pricing.heroBody') }}
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-3" data-aos="fade-up" data-aos-delay="180">
            <BaseButton size="lg" :to="ctaTarget">
              {{ registrationOpen ? t('pricing.getStarted') : t(ctaLabelKey) }}
            </BaseButton>
            <BaseButton size="lg" variant="secondary" to="#plans">
              {{ t('pricing.hero.explorePlans') }}
            </BaseButton>
          </div>

          <p
            class="mt-6 flex items-start gap-2 text-small leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="220"
          >
            <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />
            {{ t('pricing.inviteNote') }}
          </p>
        </div>

        <div class="min-w-0" data-aos="fade-up" data-aos-delay="140">
          <div
            class="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-md md:p-7"
          >
            <div
              class="pointer-events-none absolute -end-12 -top-16 size-48 rounded-full bg-brand-100/60 blur-2xl dark:bg-brand-700/20"
              aria-hidden="true"
            />

            <div class="relative flex items-start gap-3">
              <span
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring"
              >
                <ShieldCheck class="size-5" aria-hidden="true" />
              </span>
              <div class="min-w-0">
                <h2 class="text-h3 font-semibold text-ink">{{ t('pricing.hero.clarityTitle') }}</h2>
                <p class="mt-1 text-small leading-relaxed text-muted">
                  {{ t('pricing.hero.clarityBody') }}
                </p>
              </div>
            </div>

            <dl class="relative mt-6 space-y-2.5">
              <div
                v-for="row in rows"
                :key="row.label"
                class="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2/60 px-3 py-2"
              >
                <dt class="flex items-center gap-2 text-small text-ink">
                  <component :is="row.icon" class="size-4 shrink-0" :class="row.tone" aria-hidden="true" />
                  {{ t(row.label) }}
                </dt>
                <dd class="metric text-small font-semibold text-ink">
                  {{ loading ? '—' : row.value() }}
                </dd>
              </div>
            </dl>

            <p class="relative mt-5 border-t border-line pt-4 text-caption leading-relaxed text-subtle">
              {{ t('pricing.hero.planNote') }}
            </p>
            <p class="relative mt-2 text-caption text-subtle">
              {{ t('pricing.hero.visualCaption') }}
            </p>
          </div>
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
