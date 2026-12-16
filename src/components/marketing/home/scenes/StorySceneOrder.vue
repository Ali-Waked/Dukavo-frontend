<script setup lang="ts">
import { useId } from 'vue'
import { CheckCircle2, Package } from '@/components/icons'
import { useI18n } from '@/i18n'

const { t } = useI18n()
const maskId = `story-connector-${useId()}`
const CONNECTOR = 'M30 0 C 30 16 70 16 70 32'
</script>

<template>
  <div class="flex w-full flex-col">
    <div
      class="scene-fade max-w-[88%] rounded-2xl rounded-ss-sm border border-line bg-surface px-3 py-1.5 text-ink shadow-xs"
    >
      <p class="text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] leading-[1.5]">
        {{ t('marketing.home.demoMsgJackets') }}
      </p>
    </div>

    <!-- A dashed line that draws itself from the bubble down to the ticket. -->
    <svg
      class="scene-connector my-0.5 h-5 w-full"
      viewBox="0 0 200 32"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <mask :id="maskId">
          <path
            :d="CONNECTOR"
            class="scene-connector-draw"
            fill="none"
            stroke="white"
            stroke-width="8"
            stroke-linecap="round"
            pathLength="1"
            vector-effect="non-scaling-stroke"
          />
        </mask>
      </defs>
      <path
        :d="CONNECTOR"
        :mask="`url(#${maskId})`"
        class="text-brand-700"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-dasharray="4 4"
        vector-effect="non-scaling-stroke"
      />
    </svg>

    <!-- The structured order, not a note on a desk. -->
    <div
      class="rounded-xl border border-line bg-surface p-[clamp(0.625rem,1.8vw,1rem)] shadow-xs"
    >
      <div class="scene-row flex items-center justify-between gap-2" style="--d: 0.75s">
        <b class="metric text-[clamp(0.9375rem,0.9rem+0.14vw,1rem)] text-ink">#1043</b>
        <span
          class="rounded-full bg-info-soft px-2 py-0.5 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-medium text-info-ink"
        >
          {{ t('status.order.confirmed') }}
        </span>
      </div>

      <div
        class="scene-row mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-canvas px-2.5 py-1.5"
        style="--d: 0.95s"
      >
        <span
          class="flex min-w-0 items-center gap-2 text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] text-ink"
        >
          <Package class="size-4 shrink-0 text-brand-700" aria-hidden="true" />
          <span class="min-w-0 break-words">{{ t('marketing.home.demoProductJacket') }}</span>
        </span>
        <b class="metric shrink-0 text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] text-ink">
          ×2
        </b>
      </div>

      <p
        class="scene-row mt-1.5 flex items-center gap-1.5 text-[clamp(0.875rem,0.84rem+0.1vw,0.9375rem)] text-success-ink"
        style="--d: 1.15s"
      >
        <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
        {{ t('marketing.home.demoWaStock') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.scene-fade {
  animation: scene-fade 0.3s ease both;
}

.scene-row {
  animation: scene-rise 0.4s var(--ease-out-quart) var(--d, 0s) both;
}

.scene-connector-draw {
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  animation: scene-draw 0.6s ease-out 0.35s both;
}

/* The connector starts on the reader's side — mirror the whole line for RTL. */
[dir='rtl'] .scene-connector {
  transform: scaleX(-1);
}

@keyframes scene-fade {
  from {
    opacity: 0;
  }
}

@keyframes scene-rise {
  from {
    opacity: 0;
    transform: translateY(0.75rem);
  }
}

@keyframes scene-draw {
  from {
    stroke-dashoffset: 1;
  }
}
</style>
