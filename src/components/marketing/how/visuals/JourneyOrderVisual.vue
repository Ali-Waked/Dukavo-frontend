<script setup lang="ts">
import { CheckCircle2, MessageCircle, Package, Store } from '@/components/icons'
import { useI18n } from '@/i18n'
import HowVisualFrame from '../HowVisualFrame.vue'

/**
 * Step 03 — the two ways an order arrives, and the one record that follows.
 *
 * A conversation order and a storefront order are drawn as separate sources
 * converging into a single card. The timeline is the real status set
 * (`confirmed → processing → delivered`), not an invented fulfilment flow.
 */
const { t } = useI18n()

const TIMELINE = [
  { labelKey: 'status.order.confirmed', done: true },
  { labelKey: 'status.order.processing', done: true },
  { labelKey: 'status.order.delivered', done: false },
] as const
</script>

<template>
  <HowVisualFrame
    :label="t('marketing.how.visualOrderLabel')"
    :note="t('marketing.how.journeyOrderDetail')"
  >
    <template #badge>
      <span class="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-caption font-medium text-brand-ink">
        {{ t('marketing.how.visualOrderRecord') }}
      </span>
    </template>

    <template #default="{ visible }">
      <div class="order-visual" :class="{ 'is-visible': visible }">
        <div class="grid grid-cols-2 gap-2">
          <div class="order-source rounded-lg border border-line bg-canvas p-2" style="--d: 0ms">
            <p class="flex items-center gap-1.5 text-caption font-semibold text-muted">
              <MessageCircle class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              {{ t('marketing.how.visualOrderFromChat') }}
            </p>
            <div class="mt-2 rounded-lg rounded-ss-sm bg-brand-soft px-2 py-1.5 text-caption text-brand-ink">
              {{ t('marketing.home.demoMsgJackets') }}
            </div>
          </div>

          <div class="order-source rounded-lg border border-line bg-canvas p-2" style="--d: 100ms">
            <p class="flex items-center gap-1.5 text-caption font-semibold text-muted">
              <Store class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              {{ t('marketing.how.visualOrderFromStore') }}
            </p>
            <div class="mt-2 space-y-1">
              <p class="flex items-center gap-1.5 text-caption text-ink">
                <Package class="size-3 shrink-0 text-brand-700" aria-hidden="true" />
                <span class="truncate">{{ t('marketing.how.visualOrderItem') }}</span>
              </p>
              <p class="text-caption text-muted">{{ t('marketing.how.visualOrderGuest') }}</p>
            </div>
          </div>
        </div>

        <svg
          class="order-converge h-6 w-full text-line-strong"
          viewBox="0 0 400 24"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <path class="order-line" pathLength="1" d="M100 0C100 14 200 10 200 24" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" />
          <path class="order-line" pathLength="1" d="M300 0C300 14 200 10 200 24" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" style="--d: 120ms" />
        </svg>

        <div class="order-record rounded-xl border border-brand-soft-border bg-surface p-3 shadow-xs" style="--d: 220ms">
          <div class="flex items-center justify-between gap-2">
            <span class="metric text-small font-semibold text-ink">
              {{ t('marketing.how.heroOrder', { number: '1043' }) }}
            </span>
            <span class="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success-ink ring-1 ring-success-border">
              <CheckCircle2 class="size-3" aria-hidden="true" />
              {{ t('status.order.confirmed') }}
            </span>
          </div>

          <div class="mt-2 flex items-center gap-2 rounded-lg bg-canvas p-2">
            <span class="grid size-8 shrink-0 place-items-center rounded-md bg-surface-3 text-muted">
              <Package class="size-4" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-caption font-medium text-ink">{{ t('marketing.home.demoProductJacket') }}</p>
              <p class="text-caption text-muted">{{ t('marketing.how.visualOrderItem') }}</p>
            </div>
            <span class="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-caption text-muted">
              {{ t('marketing.how.visualOrderPayment') }}
            </span>
          </div>

          <ol class="mt-3 flex items-center justify-between gap-1">
            <li
              v-for="stage in TIMELINE"
              :key="stage.labelKey"
              class="flex flex-1 flex-col items-center gap-1"
            >
              <span
                class="size-2 rounded-full"
                :class="stage.done ? 'bg-brand-700' : 'bg-line-strong'"
                aria-hidden="true"
              />
              <span
                class="text-center text-caption leading-tight"
                :class="stage.done ? 'font-medium text-ink' : 'text-muted'"
              >
                {{ t(stage.labelKey) }}
              </span>
            </li>
          </ol>
        </div>
      </div>
    </template>
  </HowVisualFrame>
</template>

<style scoped>
.order-source,
.order-record {
  opacity: 0;
  transform: translateY(8px);
  transition:
    opacity 0.5s var(--ease-out-quart),
    transform 0.5s var(--ease-out-quart);
  transition-delay: var(--d, 0ms);
}

.order-visual.is-visible .order-source,
.order-visual.is-visible .order-record {
  opacity: 1;
  transform: none;
}

.order-line {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 0.8s var(--ease-out-quart) var(--d, 0.35s);
}

.order-visual.is-visible .order-line {
  stroke-dashoffset: 0;
}

@media (prefers-reduced-motion: reduce) {
  .order-source,
  .order-record {
    opacity: 1;
    transform: none;
    transition: none;
  }

  .order-line {
    stroke-dashoffset: 0;
    transition: none;
  }
}
</style>
