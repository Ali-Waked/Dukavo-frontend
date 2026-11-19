<script setup lang="ts">
import { Users } from '@/components/icons'
import { useI18n } from '@/i18n'

const { t } = useI18n()

const PERMISSIONS = [
  'marketing.home.demoPermViewOrders',
  'marketing.home.demoPermEditStock',
  'marketing.home.demoPermDeleteOrders',
] as const
</script>

<template>
  <div
    class="flex w-full flex-col rounded-xl border border-line bg-surface p-[clamp(0.75rem,2vw,1rem)] shadow-xs"
  >
    <div class="flex items-center gap-2 border-b border-line pb-2.5">
      <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
        <Users class="size-4" aria-hidden="true" />
      </span>
      <b class="min-w-0 truncate text-[clamp(0.9375rem,0.9rem+0.14vw,1rem)] text-ink">
        {{ t('marketing.home.stepTeam') }}
      </b>
      <span
        class="ms-auto shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-medium text-muted ring-1 ring-line"
      >
        {{ t('marketing.home.roleOwner') }}
      </span>
    </div>

    <div
      v-for="(permission, index) in PERMISSIONS"
      :key="permission"
      class="scene-row flex items-center justify-between gap-2 border-b border-line py-2.5 text-[clamp(0.875rem,0.84rem+0.14vw,0.9375rem)] text-ink last:border-b-0 last:pb-0"
      :style="{ '--d': `${0.25 + index * 0.3}s` }"
    >
      <span class="min-w-0 break-words">{{ t(permission) }}</span>
      <!-- Decorative switch — flips on, one by one. -->
      <span class="story-toggle" aria-hidden="true" />
    </div>
  </div>
</template>

<style scoped>
.scene-row {
  animation: scene-rise 0.4s var(--ease-out-quart) var(--d, 0s) both;
}

.story-toggle {
  position: relative;
  display: inline-block;
  width: 2.25rem;
  height: 1.25rem;
  flex-shrink: 0;
  border-radius: 9999px;
  background-color: var(--color-brand-700);
  animation: toggle-on 0.3s var(--ease-out-quart) var(--d, 0s) both;
}

.story-toggle::before {
  content: '';
  position: absolute;
  top: 0.125rem;
  inset-inline-start: 0.125rem;
  width: 1rem;
  height: 1rem;
  border-radius: 9999px;
  background-color: #fff;
  transform: translateX(1rem);
  animation: knob-on 0.3s var(--ease-out-quart) var(--d, 0s) both;
}

[dir='rtl'] .story-toggle::before {
  transform: translateX(-1rem);
}

@keyframes scene-rise {
  from {
    opacity: 0;
    transform: translateY(0.75rem);
  }
}

@keyframes toggle-on {
  from {
    background-color: var(--color-surface-3);
  }
}

@keyframes knob-on {
  from {
    transform: translateX(0);
  }
}
</style>
