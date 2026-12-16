<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { ArrowLeft, ArrowRight, Sparkles } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useInView } from '@/composables/useInView'
import { useReducedMotion } from '@/composables/useReducedMotion'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import CompareSlider from './CompareSlider.vue'
import CompareBeforeScene from './CompareBeforeScene.vue'
import CompareAfterScene from './CompareAfterScene.vue'

/**
 * "Before & After Dukavo" — an interactive comparison that turns the merchant's
 * daily chaos into a clear, structured operation.
 *
 * The section owns the copy, the scroll-triggered reveal choreography and the
 * concluding call to action. The drag interaction stays inside `CompareSlider`,
 * while the two animated scenes live in their own components so the motion
 * timelines remain readable and maintainable.
 */
const { t, dir } = useI18n()
const reduced = useReducedMotion()
const { target: primaryTarget, registrationOpen } = useRegistrationCta()

const position = ref(50)
const { el: sectionEl, inView } = useInView<HTMLElement>({ threshold: 0.2, rootMargin: '0px 0px -6% 0px' })

const scenesActive = computed(() => inView.value || reduced.value)
const ArrowIcon = computed(() => (dir.value === 'rtl' ? ArrowLeft : ArrowRight))

const primaryLabel = computed(() => t('marketing.home.compareCtaPrimary'))
</script>

<template>
  <section ref="sectionEl" class="py-12 md:py-16 lg:py-24">
    <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <!-- Introduction -->
      <div class="mx-auto max-w-3xl text-center">
        <span
          class="intro-chip inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-medium text-muted"
          :class="{ 'is-show': inView || reduced }"
        >
          <Sparkles class="size-3.5 text-brand-700" aria-hidden="true" />
          {{ t('marketing.home.compareEyebrow') }}
        </span>

        <h2
          class="compare-title mt-5 font-semibold tracking-tight text-ink"
          :class="{ 'is-show': inView || reduced }"
        >
          <span class="title-line block" style="--i: 0">{{ t('marketing.home.compareTitleLine1') }}</span>
          <span class="title-line block text-brand-ink" style="--i: 1">{{ t('marketing.home.compareTitleLine2') }}</span>
        </h2>

        <p
          class="compare-sub mt-4 font-medium text-ink/90"
          :class="{ 'is-show': inView || reduced }"
        >
          {{ t('marketing.home.compareSubtitle') }}
        </p>

        <p
          class="compare-desc mx-auto mt-4 max-w-2xl text-muted"
          :class="{ 'is-show': inView || reduced }"
        >
          {{ t('marketing.home.compareDescription') }}
        </p>
      </div>

      <!-- Comparison -->
      <div class="relative mt-8 sm:mt-10 lg:mt-12" :class="{ 'stage-reveal is-show': inView || reduced }">
        <CompareSlider
          v-model="position"
          :before-label="t('marketing.home.compareBeforeLabel')"
          :after-label="t('marketing.home.compareAfterLabel')"
          :before-title="t('marketing.home.compareBeforeTitle')"
          :after-title="t('marketing.home.compareAfterTitle')"
        >
          <template #before>
            <CompareBeforeScene :active="scenesActive" :reduced="reduced" />
          </template>

          <template #after>
            <CompareAfterScene :active="scenesActive" :reduced="reduced" />
          </template>
        </CompareSlider>
      </div>

      <!-- Closing CTA -->
      <div
        class="compare-cta mx-auto mt-10 max-w-3xl overflow-hidden rounded-2xl border border-brand-soft/60 bg-surface p-6 text-center shadow-sm sm:mt-12 sm:p-8 lg:mt-14 lg:p-10"
        :class="{ 'is-show': inView || reduced }"
      >
        <div class="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_50%_0%,var(--brand-soft)_0%,transparent_70%)] opacity-70" aria-hidden="true" />
        <h3 class="text-h2 font-semibold tracking-tight text-ink">
          {{ t('marketing.home.compareCtaTitle') }}
        </h3>
        <p class="mx-auto mt-3 max-w-2xl text-body text-muted">
          {{ t('marketing.home.compareCtaBody') }}
        </p>
        <div class="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <BaseButton size="lg" :to="primaryTarget" :icon="ArrowIcon" class="w-full sm:w-auto">
            {{ primaryLabel }}
          </BaseButton>
          <BaseButton size="lg" variant="secondary" to="/how-it-works" class="w-full sm:w-auto">
            {{ t('marketing.home.compareCtaSecondary') }}
          </BaseButton>
        </div>
        <p v-if="!registrationOpen" class="mt-3 text-small text-subtle">
          {{ t('register.planSection') }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.compare-title {
  font-size: clamp(1.875rem, 1.35rem + 1.8vw, 3rem);
  line-height: 1.1;
  letter-spacing: -0.03em;
}
.compare-sub {
  font-size: clamp(1.0625rem, 1rem + 0.3vw, 1.25rem);
  line-height: 1.55;
}
.compare-desc {
  font-size: clamp(0.9375rem, 0.9rem + 0.2vw, 1.0625rem);
  line-height: 1.7;
}

/* intro choreography */
.intro-chip,
.compare-sub,
.compare-desc,
.stage-reveal,
.compare-cta {
  opacity: 0;
  transform: translateY(14px);
}
.title-line {
  opacity: 0;
  transform: translateY(16px);
}
.intro-chip.is-show {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 420ms var(--ease-out-quart), transform 420ms var(--ease-out-quart);
}
.title-line {
  transition:
    opacity 560ms var(--ease-out-quart) calc(80ms + var(--i, 0) * 120ms),
    transform 560ms var(--ease-out-quart) calc(80ms + var(--i, 0) * 120ms);
}
.compare-title.is-show .title-line {
  opacity: 1;
  transform: translateY(0);
}
.compare-sub.is-show {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 520ms var(--ease-out-quart) 260ms, transform 520ms var(--ease-out-quart) 260ms;
}
.compare-desc.is-show {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 520ms var(--ease-out-quart) 360ms, transform 520ms var(--ease-out-quart) 360ms;
}
.stage-reveal.is-show {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 600ms var(--ease-out-quart) 220ms, transform 600ms var(--ease-out-quart) 220ms;
}
.compare-cta {
  position: relative;
}
.compare-cta.is-show {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 560ms var(--ease-out-quart) 120ms, transform 560ms var(--ease-out-quart) 120ms;
}

@media (prefers-reduced-motion: reduce) {
  .intro-chip,
  .compare-sub,
  .compare-desc,
  .stage-reveal,
  .compare-cta,
  .title-line,
  .compare-title.is-show .title-line {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
