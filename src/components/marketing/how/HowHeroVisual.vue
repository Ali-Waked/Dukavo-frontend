<script setup lang="ts">
import { CheckCircle2, Package, ShoppingCart, Users } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useInView } from '@/composables/useInView'
import ChannelGlyph from './ChannelGlyph.vue'
import { CHANNELS } from './channels'
import dashboardPreview from '@/assets/images/dashboard-preview.png'

/**
 * The hero composition.
 *
 * The centre is the only genuine product image in the repository: a dashboard
 * preview rendered with the same brand tokens as the app. Around it, small
 * cards name the four moments the page explains — recognised customer, order,
 * reserved stock and delivery — so the visitor sees the journey before reading
 * a single step.
 *
 * The floating cards are illustrative sample data, and the caption says so.
 * They are hidden on small screens, where the same information is repeated in
 * a compact three-column strip below the frame, so nothing ever overflows the
 * viewport or sits on top of the screenshot at an unreadable size.
 */
const { t } = useI18n()
const { el, inView } = useInView<HTMLDivElement>({ threshold: 0.1 })
</script>

<template>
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

      <!-- Channel strip: the five supported channels, at a glance. -->
      <div
        class="hero-reveal absolute -top-4 start-6 z-20 hidden items-center gap-1.5 rounded-full border border-line bg-surface/90 py-1.5 pe-3 ps-2 shadow-md backdrop-blur sm:flex"
        style="--d: 420ms"
      >
        <ChannelGlyph v-for="channel in CHANNELS" :key="channel.id" :channel="channel.id" size="sm" />
        <span class="ms-1 text-caption font-medium text-muted">{{ t('marketing.how.heroChannels') }}</span>
      </div>

      <!-- Product frame -->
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
            {{ t('marketing.how.heroVisualLabel') }}
          </span>
          <span class="shrink-0 text-caption text-muted">
            {{ t('marketing.how.heroVisualCaption') }}
          </span>
        </div>

        <img
          :src="dashboardPreview"
          :alt="t('marketing.how.heroImageAlt')"
          width="1200"
          height="800"
          loading="eager"
          fetchpriority="high"
          decoding="async"
          class="w-full rounded-xl border border-line"
        />

        <!-- Small-screen summary of the floating cards. -->
        <div class="mt-2 grid grid-cols-3 gap-1.5 sm:hidden">
          <div class="rounded-lg border border-line bg-canvas p-2">
            <Users class="size-3.5 text-brand-700" aria-hidden="true" />
            <p class="mt-1 text-caption leading-tight font-medium text-ink">
              {{ t('marketing.how.heroCustomer') }}
            </p>
          </div>
          <div class="rounded-lg border border-line bg-canvas p-2">
            <ShoppingCart class="size-3.5 text-brand-700" aria-hidden="true" />
            <p class="mt-1 text-caption leading-tight font-medium text-ink">
              {{ t('marketing.how.heroOrder', { number: '1043' }) }}
            </p>
          </div>
          <div class="rounded-lg border border-line bg-canvas p-2">
            <Package class="size-3.5 text-brand-700" aria-hidden="true" />
            <p class="mt-1 text-caption leading-tight font-medium text-ink">
              {{ t('marketing.how.heroStock') }}
            </p>
          </div>
        </div>
      </div>

      <!-- Recognised customer -->
      <div
        class="hero-reveal absolute -start-4 bottom-16 z-20 hidden w-44 sm:block"
        style="--d: 520ms"
      >
        <div class="hero-float rounded-xl border border-line bg-surface/95 p-2.5 shadow-lg backdrop-blur">
          <div class="flex items-center gap-2">
            <span class="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-caption font-semibold text-brand-ink ring-1 ring-brand-ring">
              A
            </span>
            <div class="min-w-0">
              <p class="truncate text-small font-semibold text-ink">
                {{ t('marketing.home.demoCustomerAhmed') }}
              </p>
              <p class="flex items-center gap-1 text-caption text-success-ink">
                <CheckCircle2 class="size-3 shrink-0" aria-hidden="true" />
                {{ t('marketing.how.heroCustomer') }}
              </p>
            </div>
          </div>
          <p class="mt-1.5 truncate rounded-lg rounded-ss-sm bg-surface-2 px-1.5 py-1 text-caption text-muted">
            {{ t('marketing.home.demoMsgWhereIsMyOrder') }}
          </p>
        </div>
      </div>

      <!-- Order -->
      <div
        class="hero-reveal absolute end-2 top-[22%] z-20 hidden w-40 sm:block lg:-end-5"
        style="--d: 620ms"
      >
        <div class="hero-float rounded-xl border border-line bg-surface/95 p-2.5 shadow-lg backdrop-blur" style="animation-delay: -2.4s">
          <div class="flex items-center justify-between gap-2">
            <span class="metric text-small font-semibold text-ink">
              {{ t('marketing.how.heroOrder', { number: '1043' }) }}
            </span>
            <ShoppingCart class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
          </div>
          <p class="mt-1 truncate text-caption text-muted">
            {{ t('marketing.how.heroOrderItem') }}
          </p>
          <span class="mt-1.5 inline-flex rounded-full bg-success-soft px-1.5 py-0.5 text-caption font-semibold text-success-ink ring-1 ring-success-border">
            {{ t('status.order.confirmed') }}
          </span>
        </div>
      </div>

      <!-- Stock and delivery -->
      <div
        class="hero-reveal absolute -bottom-6 end-6 z-20 hidden sm:block"
        style="--d: 720ms"
      >
        <div class="hero-float flex items-center gap-2 rounded-full border border-line bg-surface/95 py-1.5 pe-3 ps-1.5 shadow-lg backdrop-blur" style="animation-delay: -4.8s">
          <span class="grid size-7 place-items-center rounded-full bg-accent-soft text-accent-ink">
            <Package class="size-3.5" aria-hidden="true" />
          </span>
          <span class="text-caption font-medium text-ink">{{ t('marketing.how.heroStock') }}</span>
          <span class="h-3 w-px bg-line" aria-hidden="true" />
          <span class="flex items-center gap-1 text-caption font-medium text-success-ink">
            <CheckCircle2 class="size-3" aria-hidden="true" />
            {{ t('marketing.how.heroDelivered') }}
          </span>
        </div>
      </div>
    </div>

    <p class="mt-6 flex items-center justify-center gap-1.5 text-center text-caption text-muted sm:mt-10">
      <span class="size-1.5 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />
      {{ t('marketing.how.heroProviderNote') }}
    </p>
  </div>
</template>

<style scoped>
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

/* A slow drift keeps the cards feeling alive without pulling the eye. */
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

/*
 * Scroll-linked drift, a few pixels only. Browsers without view timelines keep
 * the static composition, so this is an enhancement rather than a requirement.
 */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .hero-visual {
      animation: hero-parallax linear both;
      animation-timeline: view();
    }
  }
}

@keyframes hero-parallax {
  from {
    transform: translateY(10px);
  }

  to {
    transform: translateY(-10px);
  }
}
</style>
