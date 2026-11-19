<script setup lang="ts">
import { AlertTriangle, ArrowLeftRight, CheckCircle2, MapPin, Truck } from '@/components/icons'
import { useI18n } from '@/i18n'
import HowVisualFrame from '../HowVisualFrame.vue'

/**
 * Step 04 — stock per store and the shipping layer that depends on it.
 *
 * The bars are the only moving part: they grow from the leading edge when the
 * frame enters the viewport, and the second store's bar is deliberately short
 * because that is what triggers the low-stock row.
 */
const { t } = useI18n()

const STORES = [
  {
    nameKey: 'marketing.how.visualFulfilMain',
    value: 14,
    width: '70%',
    low: false,
  },
  {
    nameKey: 'marketing.how.visualFulfilSecond',
    value: 6,
    width: '30%',
    low: true,
  },
] as const
</script>

<template>
  <HowVisualFrame
    :label="t('marketing.how.visualFulfilLabel')"
    :note="t('marketing.how.journeyFulfilDetail')"
  >
    <template #default="{ visible }">
      <div class="fulfil-visual" :class="{ 'is-visible': visible }">
        <div class="fulfil-row rounded-xl border border-line bg-canvas p-3" style="--d: 0ms">
          <div class="flex items-center justify-between gap-2">
            <p class="text-caption font-semibold tracking-[0.1em] text-muted uppercase">
              {{ t('marketing.how.visualFulfilStock') }}
            </p>
            <span class="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-caption font-medium text-warning-ink ring-1 ring-warning-border">
              <AlertTriangle class="size-3" aria-hidden="true" />
              {{ t('marketing.how.visualFulfilLow') }}
            </span>
          </div>

          <div class="mt-2 grid gap-2">
            <div
              v-for="store in STORES"
              :key="store.nameKey"
              class="rounded-lg bg-surface p-2 ring-1 ring-line"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-caption font-medium text-ink">{{ t(store.nameKey) }}</span>
                <span class="metric text-caption font-semibold text-ink">{{ store.value }}</span>
              </div>
              <span class="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-3">
                <span
                  class="stock-bar block h-full rounded-full"
                  :class="store.low ? 'bg-warning' : 'bg-brand-700'"
                  :style="{ width: store.width }"
                />
              </span>
            </div>
          </div>

          <p class="mt-2 flex items-center justify-center gap-1.5 text-caption text-muted">
            <ArrowLeftRight class="size-3.5 text-brand-700" aria-hidden="true" />
            {{ t('marketing.how.visualFulfilTransfer') }}
          </p>
        </div>

        <div class="mt-2 grid gap-2 sm:grid-cols-2">
          <div class="fulfil-row rounded-lg border border-line bg-surface p-2.5" style="--d: 150ms">
            <p class="flex items-center gap-1.5 text-caption font-semibold text-muted">
              <Truck class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              {{ t('marketing.how.visualFulfilZone') }}
            </p>
            <p class="mt-1 text-small font-medium text-ink">{{ t('marketing.how.visualFulfilZoneValue') }}</p>
          </div>

          <div class="fulfil-row rounded-lg border border-line bg-surface p-2.5" style="--d: 230ms">
            <p class="flex items-center gap-1.5 text-caption font-semibold text-muted">
              <MapPin class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              {{ t('marketing.how.visualFulfilTracked') }}
            </p>
            <p class="mt-1 flex items-center gap-1.5 text-small font-medium text-ink">
              <CheckCircle2 class="size-3.5 shrink-0 text-success" aria-hidden="true" />
              {{ t('marketing.how.visualFulfilTrackedValue') }}
            </p>
          </div>
        </div>
      </div>
    </template>
  </HowVisualFrame>
</template>

<style scoped>
.fulfil-row {
  opacity: 0;
  transform: translateY(8px);
  transition:
    opacity 0.5s var(--ease-out-quart),
    transform 0.5s var(--ease-out-quart);
  transition-delay: var(--d, 0ms);
}

.fulfil-visual.is-visible .fulfil-row {
  opacity: 1;
  transform: none;
}

.stock-bar {
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 0.8s var(--ease-out-quart) 0.25s;
}

[dir='rtl'] .stock-bar {
  transform-origin: right center;
}

.fulfil-visual.is-visible .stock-bar {
  transform: scaleX(1);
}

@media (prefers-reduced-motion: reduce) {
  .fulfil-row {
    opacity: 1;
    transform: none;
    transition: none;
  }

  .stock-bar {
    transform: none;
    transition: none;
  }
}
</style>
