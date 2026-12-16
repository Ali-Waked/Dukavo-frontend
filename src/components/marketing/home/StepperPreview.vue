<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useLocale } from '@/composables/useLocale'
import StorySceneConversation from './scenes/StorySceneConversation.vue'
import StorySceneCustomer from './scenes/StorySceneCustomer.vue'
import StorySceneOrder from './scenes/StorySceneOrder.vue'
import StorySceneInventory from './scenes/StorySceneInventory.vue'
import StorySceneTeam from './scenes/StorySceneTeam.vue'

/**
 * The fixed-size demo stage.
 *
 * The frame is a 4/3 box with a height that comes from its width, so every
 * step occupies exactly the same rectangle. Scenes are centred in it and swap
 * with a direction-aware slide; because the frame never changes, switching
 * steps cannot shift the page.
 *
 * A parent may cap the width (`max-w-*`) to keep the panel from becoming a
 * billboard on a stacked tablet layout; the aspect ratio still does the rest.
 * Below ~384px the 4/3 height would be shorter than the richest scene, so a
 * 15rem floor takes over. The floor is constant per width, which keeps the
 * step-to-step height stable even where it applies.
 */
const props = defineProps<{
  /** Which scene to show — matches the step ids of the story. */
  stepId: string
  /** Direction of the step change — `1` forward, `-1` backward. */
  direction: 1 | -1
}>()

const { dir } = useLocale()

const SCENES: Record<string, Component> = {
  conversation: StorySceneConversation,
  customer: StorySceneCustomer,
  order: StorySceneOrder,
  inventory: StorySceneInventory,
  team: StorySceneTeam,
}

const scene = computed<Component>(() => SCENES[props.stepId] ?? StorySceneConversation)

// Forward in reading order: LTR enters from the right, RTL enters from the left.
const slide = computed(() => {
  const forward = props.direction * (dir.value === 'rtl' ? -1 : 1)
  return forward > 0 ? 'preview-forward' : 'preview-back'
})
</script>

<template>
  <div
    class="story-stage relative flex aspect-[4/3] min-h-60 w-full items-center justify-center overflow-hidden rounded-xl border border-line bg-canvas p-[clamp(0.75rem,2.5vw,1.5rem)]"
  >
    <span class="preview-glow pointer-events-none absolute inset-0" aria-hidden="true" />

    <Transition :name="slide" mode="out-in">
      <component :is="scene" :key="stepId" class="relative w-full max-w-[26rem]" />
    </Transition>
  </div>
</template>

<style scoped>
.preview-glow {
  background: radial-gradient(circle at 50% 0%, var(--brand-soft), transparent 68%);
}

.preview-forward-enter-active,
.preview-back-enter-active {
  transition:
    opacity 0.28s var(--ease-out-quart),
    transform 0.28s var(--ease-out-quart);
}

.preview-forward-leave-active,
.preview-back-leave-active {
  transition: opacity 0.16s ease;
}

.preview-forward-enter-from {
  opacity: 0;
  transform: translateX(0.75rem);
}

.preview-forward-leave-to {
  opacity: 0;
  transform: translateX(-0.375rem);
}

.preview-back-enter-from {
  opacity: 0;
  transform: translateX(-0.75rem);
}

.preview-back-leave-to {
  opacity: 0;
  transform: translateX(0.375rem);
}

/*
 * Reduced motion: the scene still appears, it simply does not travel. The
 * global rule collapses durations; removing the transform keeps the swap calm
 * rather than turning it into a 0.01ms nudge.
 */
@media (prefers-reduced-motion: reduce) {
  .preview-forward-enter-active,
  .preview-back-enter-active,
  .preview-forward-leave-active,
  .preview-back-leave-active {
    transition: none;
  }

  .preview-forward-enter-from,
  .preview-forward-leave-to,
  .preview-back-enter-from,
  .preview-back-leave-to {
    transform: none;
  }

  /*
   * Each scene's base style is its finished state; its animations only define
   * the reveal. Removing them leaves the mock fully readable instead of
   * replaying every wipe and rise at the global 0.01ms duration.
   */
  .story-stage :deep(*),
  .story-stage :deep(*::before),
  .story-stage :deep(*::after) {
    animation: none !important;
  }
}
</style>
