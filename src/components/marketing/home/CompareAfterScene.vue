<script setup lang="ts">
import { computed } from 'vue'
import {
  BarChart3,
  CheckCircle2,
  MessageCircle,
  Package,
  ShoppingCart,
  Sparkles,
  User,
} from '@/components/icons'
import { useI18n } from '@/i18n'

const props = defineProps<{
  active: boolean
  reduced: boolean
}>()

const { t } = useI18n()

const infoRows = computed(() => [
  { key: 'customer', icon: User, label: t('marketing.home.compareAfterCustomer'), value: t('marketing.home.compareAfterCustomerValue') },
  { key: 'product', icon: ShoppingCart, label: t('marketing.home.compareAfterProduct'), value: t('marketing.home.compareAfterProductValue') },
  { key: 'qty', icon: Package, label: t('marketing.home.compareAfterQty'), value: t('marketing.home.compareAfterQtyValue') },
  { key: 'total', icon: BarChart3, label: t('marketing.home.compareAfterTotal'), value: t('marketing.home.compareAfterTotalValue') },
])

const benefits = [
  'marketing.home.compareBenefit1',
  'marketing.home.compareBenefit2',
  'marketing.home.compareBenefit3',
  'marketing.home.compareBenefit4',
  'marketing.home.compareBenefit5',
] as const

function styleFor(delay: number): Record<string, string> | undefined {
  if (props.reduced) return undefined
  return { '--d': `${delay}ms` }
}
</script>

<template>
  <div class="compare-after-scene relative flex h-full w-full flex-col">
    <div class="relative mx-auto w-full max-w-[22rem] min-w-0 flex-1">
      <!-- incoming conversation card -->
      <div
        class="reveal-card rounded-xl border border-line bg-canvas p-3 shadow-xs"
        :class="{ 'is-show': active || reduced }"
        :style="styleFor(0)"
      >
        <div class="flex items-center gap-2.5">
          <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-success-soft text-success-ink ring-1 ring-success/20">
            <MessageCircle class="size-4" aria-hidden="true" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-[0.8125rem] font-medium text-muted">{{ t('marketing.home.compareIncoming') }}</p>
            <p class="truncate text-sm font-semibold text-ink">{{ t('marketing.home.compareIncomingMsg') }}</p>
          </div>
        </div>
      </div>

      <!-- transform indicator -->
      <div class="flex justify-center py-2">
        <span
          class="transform-pill inline-flex items-center gap-1.5 rounded-full border border-brand-soft bg-brand-soft px-3 py-1 text-[0.75rem] font-semibold text-brand-ink shadow-xs"
          :class="{ 'is-show': active || reduced }"
          :style="styleFor(320)"
        >
          <Sparkles class="size-3.5" aria-hidden="true" />
          {{ t('marketing.home.compareTransforming') }}
        </span>
      </div>

      <!-- structured dashboard cards -->
      <div class="space-y-2">
        <div
          class="reveal-card rounded-xl border border-brand-soft/60 bg-surface p-3 shadow-sm ring-1 ring-brand-ring/30"
          :class="{ 'is-show': active || reduced }"
          :style="styleFor(520)"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[0.75rem] font-medium uppercase tracking-wide text-muted">{{ t('marketing.home.compareOrderLabel') }}</p>
              <p class="mt-0.5 text-sm font-semibold text-ink">{{ t('marketing.home.compareAfterCustomerValue') }} · {{ t('marketing.home.compareAfterProductValue') }}</p>
            </div>
            <span class="status-chip inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[0.75rem] font-semibold text-brand-ink ring-1 ring-brand-ring/40" :class="{ pulse: active && !reduced }">
              <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
              {{ t('marketing.home.compareAfterStatusValue') }}
            </span>
          </div>
          <div class="mt-2.5 grid grid-cols-2 gap-1.5">
            <div
              v-for="(row, i) in infoRows"
              :key="row.key"
              class="reveal-row flex items-center gap-2 rounded-lg bg-canvas px-2 py-1.5"
              :class="{ 'is-show': active || reduced }"
              :style="styleFor(700 + i * 90)"
            >
              <component :is="row.icon" class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              <span class="min-w-0 truncate text-[0.75rem] text-muted">{{ row.label }}</span>
              <b class="ms-auto truncate text-[0.75rem] font-semibold text-ink">{{ row.value }}</b>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div
            class="reveal-card rounded-xl border border-line bg-canvas p-2.5 shadow-xs"
            :class="{ 'is-show': active || reduced }"
            :style="styleFor(1100)"
          >
            <p class="flex items-center gap-1.5 text-[0.75rem] font-medium text-muted">
              <Package class="size-3.5 text-brand-700" aria-hidden="true" />
              {{ t('marketing.home.compareStockCard') }}
            </p>
            <p class="mt-1 text-sm font-semibold text-ink">{{ t('marketing.home.compareStockValue') }}</p>
            <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div class="stock-bar h-full rounded-full bg-brand-700" :class="{ 'is-show': active || reduced }" />
            </div>
          </div>
          <div
            class="reveal-card rounded-xl border border-line bg-canvas p-2.5 shadow-xs"
            :class="{ 'is-show': active || reduced }"
            :style="styleFor(1200)"
          >
            <p class="flex items-center gap-1.5 text-[0.75rem] font-medium text-muted">
              <BarChart3 class="size-3.5 text-brand-700" aria-hidden="true" />
              {{ t('marketing.home.compareInsightCard') }}
            </p>
            <p class="mt-1 text-sm font-semibold text-ink">{{ t('marketing.home.compareInsightValue') }}</p>
            <p class="mt-0.5 text-[0.75rem] text-success-ink">{{ t('marketing.home.compareInsightSub') }}</p>
          </div>
        </div>

        <p
          class="reveal-card flex items-center justify-center gap-1.5 pt-0.5 text-[0.8125rem] font-medium text-success-ink"
          :class="{ 'is-show': active || reduced }"
          :style="styleFor(1320)"
        >
          <CheckCircle2 class="size-4" aria-hidden="true" />
          {{ t('marketing.home.compareSuccess') }}
        </p>
      </div>
    </div>

    <!-- benefits -->
    <ul class="mx-auto mt-3 grid w-full max-w-[22rem] grid-cols-1 gap-1.5 sm:mt-4 sm:grid-cols-2" :aria-label="t('marketing.home.compareBenefitTitle')">
      <li
        v-for="(key, i) in benefits"
        :key="key"
        class="benefit-item flex items-start gap-2 rounded-lg border border-brand-soft/50 bg-brand-soft/30 px-2.5 py-1.5 text-[0.8125rem] leading-snug text-ink"
        :class="[{ 'is-show': active || reduced }, i === 4 ? 'sm:col-span-2' : '']"
        :style="styleFor(1000 + i * 90)"
      >
        <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden="true" />
        <span>{{ t(key) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.reveal-card,
.reveal-row,
.transform-pill,
.benefit-item {
  opacity: 0;
  transform: translateY(10px) scale(0.985);
}
.reveal-card.is-show,
.reveal-row.is-show,
.transform-pill.is-show,
.benefit-item.is-show {
  opacity: 1;
  transform: translateY(0) scale(1);
  transition:
    opacity 460ms var(--ease-out-quart) var(--d, 0ms),
    transform 460ms var(--ease-out-quart) var(--d, 0ms);
}
.status-chip.pulse {
  box-shadow: 0 0 0 0 var(--brand-ring);
  animation: status-pulse 2.2s ease-out infinite;
}
@keyframes status-pulse {
  0% { box-shadow: 0 0 0 0 var(--brand-ring); }
  70% { box-shadow: 0 0 0 8px transparent; }
  100% { box-shadow: 0 0 0 0 transparent; }
}
.stock-bar {
  width: 0%;
  transition: width 900ms var(--ease-out-quart) 1250ms;
}
.stock-bar.is-show {
  width: 68%;
}
@media (prefers-reduced-motion: reduce) {
  .reveal-card,
  .reveal-row,
  .transform-pill,
  .benefit-item,
  .stock-bar {
    opacity: 1;
    transform: none;
    transition: none;
    animation: none;
  }
  .stock-bar,
  .stock-bar.is-show {
    width: 68%;
  }
}
</style>
