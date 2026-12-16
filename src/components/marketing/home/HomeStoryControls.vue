<script setup lang="ts">
import { ArrowLeft, ArrowRight, Pause, Play } from '@/components/icons'
import { useI18n } from '@/i18n'

/**
 * Prev / next arrows plus the visible Play/Pause control for the story's
 * autoplay, with a single thin progress bar for the current step.
 *
 * Every control is at least 44×44px. The progress bar is decorative: the
 * Play/Pause button is the state that assistive technology can act on. Hover,
 * focus and touch pause the timer in `useAutoplay`; the bar reads the same
 * `running` state so it pauses exactly where the timer does.
 */
defineProps<{
  current: number
  total: number
  userPaused: boolean
  reduced: boolean
  running: boolean
  progressKey: number
  durationMs: number
}>()

defineEmits<{
  previous: []
  next: []
  toggle: []
}>()

const { t } = useI18n()
</script>

<template>
  <div class="w-full">
    <!-- Auto-advance indicator. Hidden when there is no timer to show. -->
    <div
      v-if="!reduced"
      class="h-1 w-full overflow-hidden rounded-full bg-surface-3"
      aria-hidden="true"
    >
      <span
        :key="progressKey"
        class="story-control-progress block h-full w-full bg-brand-700"
        :style="{
          animationDuration: `${durationMs}ms`,
          animationPlayState: running ? 'running' : 'paused',
        }"
      />
    </div>

    <div class="mt-3 flex flex-wrap items-center gap-2.5 sm:gap-3">
      <button
        type="button"
        class="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition hover:bg-surface-2 hover:text-brand-ink disabled:opacity-45"
        :disabled="current === 0"
        :aria-label="t('action.previous')"
        @click="$emit('previous')"
      >
        <ArrowLeft class="size-5 rtl:-scale-x-100" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="grid size-11 shrink-0 place-items-center rounded-full bg-brand-700 text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-45"
        :disabled="current === total - 1"
        :aria-label="t('action.next')"
        @click="$emit('next')"
      >
        <ArrowRight class="size-5 rtl:-scale-x-100" aria-hidden="true" />
      </button>

      <button
        v-if="!reduced"
        type="button"
        class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[clamp(0.875rem,0.84rem+0.12vw,0.9375rem)] font-medium text-ink transition hover:bg-surface-2 hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        :aria-label="userPaused ? t('marketing.home.storyPlay') : t('marketing.home.storyPause')"
        @click="$emit('toggle')"
      >
        <component :is="userPaused ? Play : Pause" class="size-4" aria-hidden="true" />
        {{ userPaused ? t('marketing.home.storyPlay') : t('marketing.home.storyPause') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.story-control-progress {
  transform-origin: left center;
  animation-name: story-control-progress;
  animation-timing-function: linear;
  animation-fill-mode: both;
}

[dir='rtl'] .story-control-progress {
  transform-origin: right center;
}

@keyframes story-control-progress {
  from {
    transform: scaleX(0);
  }
}
</style>
