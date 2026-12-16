<script setup lang="ts">
import { CheckCircle2, MessageCircle } from '@/components/icons'
import { useI18n } from '@/i18n'

const { t } = useI18n()
</script>

<template>
  <div class="flex w-full flex-col gap-[clamp(0.5rem,1.4vw,0.875rem)]">
    <!-- The shared inbox header: one channel, one fresh conversation. -->
    <div
      class="flex items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2 shadow-xs"
    >
      <span
        class="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-ink"
      >
        <MessageCircle class="size-4" aria-hidden="true" />
      </span>
      <span
        class="min-w-0 truncate text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] font-semibold text-ink"
      >
        {{ t('marketing.home.demoWhatsapp') }}
      </span>
      <span
        class="ms-auto shrink-0 rounded-full bg-brand-700 px-2 py-0.5 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-semibold text-white"
      >
        {{ t('marketing.home.demoNew') }}
      </span>
    </div>

    <!-- The message is typed in, wipe-revealed in reading direction. -->
    <div
      class="scene-type max-w-[88%] rounded-2xl rounded-ss-sm border border-line bg-surface px-3 py-2 text-ink shadow-xs"
    >
      <p class="text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] leading-[1.5]">
        {{ t('marketing.home.demoMsgJackets') }}
      </p>
    </div>

    <!-- A follow-up keeps the same thread, and fills the mock with real content. -->
    <div
      class="scene-second max-w-[78%] rounded-2xl rounded-ss-sm border border-line bg-surface px-3 py-2 text-ink shadow-xs"
    >
      <p class="text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] leading-[1.5]">
        {{ t('marketing.home.demoMsgWhereIsMyOrder') }}
      </p>
    </div>

    <!-- ...then the arrival chip slides up. -->
    <div
      class="scene-chip ms-auto inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-medium text-brand-ink ring-1 ring-brand-ring"
    >
      <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
      {{ t('marketing.home.demoNew') }} · {{ t('marketing.home.demoWhatsapp') }}
    </div>
  </div>
</template>

<style scoped>
.scene-type {
  animation: scene-wipe 0.9s steps(22, end) 0.15s both;
}

@keyframes scene-wipe {
  from {
    clip-path: inset(0 100% 0 0);
  }

  to {
    clip-path: inset(0 0 0 0);
  }
}

[dir='rtl'] .scene-type {
  animation-name: scene-wipe-rtl;
}

@keyframes scene-wipe-rtl {
  from {
    clip-path: inset(0 0 0 100%);
  }

  to {
    clip-path: inset(0 0 0 0);
  }
}

.scene-second {
  animation: scene-rise 0.45s var(--ease-out-quart) 0.95s both;
}

.scene-chip {
  animation: scene-rise 0.45s var(--ease-out-quart) 1.25s both;
}

@keyframes scene-rise {
  from {
    opacity: 0;
    transform: translateY(0.75rem);
  }
}
</style>
