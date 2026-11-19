<script setup lang="ts">
import { CheckCircle2, MessageCircle } from '@/components/icons'
import { useI18n } from '@/i18n'

const { t } = useI18n()
</script>

<template>
  <div
    class="scene-card flex w-full flex-col gap-[clamp(0.5rem,1.4vw,0.75rem)] rounded-xl border border-line bg-surface p-[clamp(0.75rem,2vw,1.125rem)] shadow-xs"
  >
    <!-- Identity row builds first. -->
    <div class="scene-row flex items-center gap-2.5" style="--d: 0.25s">
      <span
        class="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-[clamp(0.875rem,0.84rem+0.14vw,1rem)] font-semibold text-brand-ink"
      >
        {{ t('marketing.home.demoCustomerAhmed').charAt(0) }}
      </span>
      <span class="min-w-0">
        <b
          class="block truncate text-[clamp(0.9375rem,0.9rem+0.14vw,1rem)] font-semibold text-ink"
        >
          {{ t('marketing.home.demoCustomerAhmed') }}
        </b>
        <span
          class="flex items-center gap-1 text-[clamp(0.875rem,0.84rem+0.1vw,0.9375rem)] text-muted"
        >
          <MessageCircle class="size-3.5 shrink-0" aria-hidden="true" />
          {{ t('marketing.home.demoWhatsapp') }}
        </span>
      </span>
      <CheckCircle2 class="ms-auto size-5 shrink-0 text-success" aria-hidden="true" />
    </div>

    <!-- The two facts the team needs before replying. -->
    <dl class="scene-row grid grid-cols-2 gap-2 border-t border-line pt-2.5" style="--d: 0.5s">
      <div class="min-w-0 rounded-lg bg-canvas px-2 py-1.5">
        <dt class="text-[clamp(0.875rem,0.84rem+0.1vw,0.9375rem)] leading-[1.35] text-muted">
          {{ t('marketing.home.demoPreviousOrders') }}
        </dt>
        <dd class="metric mt-0.5 text-[clamp(1rem,0.95rem+0.2vw,1.125rem)] text-ink">12</dd>
      </div>
      <div class="min-w-0 rounded-lg bg-canvas px-2 py-1.5">
        <dt class="text-[clamp(0.875rem,0.84rem+0.1vw,0.9375rem)] leading-[1.35] text-muted">
          {{ t('marketing.home.demoSource') }}
        </dt>
        <dd
          class="mt-0.5 truncate text-[clamp(0.875rem,0.84rem+0.1vw,0.9375rem)] font-semibold text-ink"
        >
          {{ t('marketing.home.demoWhatsapp') }}
        </dd>
      </div>
    </dl>

    <!-- History row follows, carrying the recognition chip. -->
    <div
      class="scene-row flex items-center justify-center gap-1.5 rounded-lg bg-brand-soft px-2.5 py-1.5 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-medium text-brand-ink ring-1 ring-brand-ring"
      style="--d: 0.8s"
    >
      <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
      {{ t('marketing.home.demoIdentified') }}
    </div>
  </div>
</template>

<style scoped>
.scene-card {
  animation: scene-pop 0.4s var(--ease-out-quart) 0.1s both;
}

.scene-row {
  animation: scene-rise 0.4s var(--ease-out-quart) var(--d, 0s) both;
}

@keyframes scene-pop {
  from {
    opacity: 0;
    transform: translateY(0.5rem) scale(0.97);
  }
}

@keyframes scene-rise {
  from {
    opacity: 0;
    transform: translateY(0.75rem);
  }
}
</style>
