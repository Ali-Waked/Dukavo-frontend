<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { AlertTriangle, Package } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useReducedMotion } from '@/composables/useReducedMotion'

const { t } = useI18n()
const reduced = useReducedMotion()

const STOCK_START = 14
const STOCK_END = 12
const SHIRT_STOCK = 18

const stock = ref(STOCK_START)
const low = ref(false)

let counter: ReturnType<typeof setInterval> | null = null

function settle(): void {
  stock.value = STOCK_END
  low.value = true
}

onMounted(() => {
  if (reduced.value) {
    settle()
    return
  }
  counter = setInterval(() => {
    stock.value -= 1
    if (stock.value <= STOCK_END) {
      settle()
      if (counter !== null) {
        clearInterval(counter)
        counter = null
      }
    }
  }, 450)
})

onBeforeUnmount(() => {
  if (counter !== null) clearInterval(counter)
})
</script>

<template>
  <div class="flex w-full flex-col gap-[clamp(0.5rem,1.4vw,0.75rem)]">
    <!-- Jacket: bars grow, stock ticks 14 → 12, the low row turns amber. -->
    <div
      class="scene-row rounded-xl border border-line bg-surface p-[clamp(0.75rem,2vw,1rem)] shadow-xs"
      style="--d: 0.15s"
    >
      <div class="flex items-center justify-between gap-2">
        <span
          class="flex min-w-0 items-center gap-1.5 text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] text-ink"
        >
          <Package class="size-4 shrink-0 text-brand-700" aria-hidden="true" />
          <span class="min-w-0 break-words">{{ t('marketing.home.demoProductJacket') }}</span>
        </span>
        <b class="metric shrink-0 text-[clamp(0.9375rem,0.9rem+0.14vw,1rem)] text-ink">
          {{ stock }}
        </b>
      </div>

      <span class="relative mt-2 block h-2 overflow-hidden rounded-full bg-surface-3">
        <span
          class="story-bar absolute inset-y-0 start-0 block w-[60%] rounded-full bg-brand-700"
          style="--bar-d: 0.3s"
        />
        <span
          class="absolute inset-y-0 start-0 block w-[60%] rounded-full bg-warning transition-opacity duration-300"
          :class="low ? 'opacity-100' : 'opacity-0'"
        />
      </span>

      <div class="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p
          class="flex items-center gap-1.5 text-[clamp(0.875rem,0.84rem+0.1vw,0.9375rem)] text-warning-ink"
        >
          <AlertTriangle class="size-3.5 shrink-0" aria-hidden="true" />
          {{ t('marketing.home.demoStockAlert') }}
        </p>
        <span
          class="rounded-full bg-warning-soft px-2 py-0.5 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-semibold text-warning-ink ring-1 ring-warning-border"
        >
          {{ t('marketing.home.demoLowStock') }}
        </span>
      </div>
    </div>

    <!-- A second product proves the same stock rule applies per item. -->
    <div
      class="scene-row rounded-xl border border-line bg-surface p-[clamp(0.75rem,2vw,1rem)] shadow-xs"
      style="--d: 0.45s"
    >
      <div class="flex items-center justify-between gap-2">
        <span
          class="flex min-w-0 items-center gap-1.5 text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] text-ink"
        >
          <Package class="size-4 shrink-0 text-brand-700" aria-hidden="true" />
          <span class="min-w-0 break-words">{{ t('marketing.home.demoProductShirt') }}</span>
        </span>
        <b class="metric shrink-0 text-[clamp(0.9375rem,0.9rem+0.14vw,1rem)] text-ink">
          {{ SHIRT_STOCK }}
        </b>
      </div>

      <span class="relative mt-2 block h-2 overflow-hidden rounded-full bg-surface-3">
        <span
          class="story-bar absolute inset-y-0 start-0 block w-[75%] rounded-full bg-brand-700"
          style="--bar-d: 0.55s"
        />
      </span>
    </div>
  </div>
</template>

<style scoped>
.scene-row {
  animation: scene-rise 0.4s var(--ease-out-quart) var(--d, 0s) both;
}

.story-bar {
  transform-origin: left center;
  animation: scene-grow 0.7s var(--ease-out-quart) var(--bar-d, 0.3s) both;
}

[dir='rtl'] .story-bar {
  transform-origin: right center;
}

@keyframes scene-rise {
  from {
    opacity: 0;
    transform: translateY(0.75rem);
  }
}

@keyframes scene-grow {
  from {
    transform: scaleX(0);
  }
}
</style>
