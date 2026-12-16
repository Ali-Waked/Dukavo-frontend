<script setup lang="ts">
import { computed, ref } from 'vue'
import { MessageCircle, Package, ShoppingCart, UserCog, Users } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import { useAutoplay } from '@/composables/useAutoplay'
import StepperTabs from './StepperTabs.vue'
import StepperPreview from './StepperPreview.vue'
import HomeStoryControls from './HomeStoryControls.vue'

/**
 * The "from conversation to order" story — five steps of the daily flow.
 *
 * It plays itself like a small product demo while the section is in view:
 * the active tab fills with progress, the stage performs a choreographed
 * scene per step, and the usual carousel manners apply. Hover, focus or a
 * held pointer pause it mid-step; the Play/Pause button makes the choice
 * sticky; arrow keys drive the tabs; reduced-motion visitors always navigate
 * by hand.
 *
 * The stage is a fixed 4/3 frame and the copy column reserves the height of
 * its longest body, so moving between steps never changes the card's height.
 */

interface Step {
  id: string
  titleKey: MessageKey
  bodyKey: MessageKey
  icon: typeof MessageCircle
}

const STEPS: Step[] = [
  { id: 'conversation', titleKey: 'marketing.home.stepConversation', bodyKey: 'marketing.home.stepConversationBody', icon: MessageCircle },
  { id: 'customer', titleKey: 'marketing.home.stepCustomer', bodyKey: 'marketing.home.stepCustomerBody', icon: Users },
  { id: 'order', titleKey: 'marketing.home.stepOrder', bodyKey: 'marketing.home.stepOrderBody', icon: ShoppingCart },
  { id: 'inventory', titleKey: 'marketing.home.stepInventory', bodyKey: 'marketing.home.stepInventoryBody', icon: Package },
  { id: 'team', titleKey: 'marketing.home.stepTeam', bodyKey: 'marketing.home.stepTeamBody', icon: UserCog },
]

const { t } = useI18n()

const sectionEl = ref<HTMLElement | null>(null)

const {
  current,
  direction,
  progressKey,
  running,
  reduced,
  userPaused,
  durationMs,
  goTo,
  next,
  previous,
  toggleUserPause,
} = useAutoplay(STEPS.length, { durationMs: 4000, container: sectionEl })

const step = computed<Step>(() => STEPS[current.value] as Step)
const counter = computed(() =>
  t('marketing.home.stepOf', { current: current.value + 1, total: STEPS.length }),
)
const live = computed(() => (running.value ? 'off' : 'polite'))

function selectTab(index: number): void {
  goTo(index, index >= current.value ? 1 : -1)
}
</script>

<template>
  <section id="story" ref="sectionEl" class="py-12 md:py-16 lg:py-24">
    <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div class="mx-auto max-w-2xl text-center" data-aos="fade-up">
        <span
          class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[clamp(0.75rem,0.72rem+0.1vw,0.8125rem)] font-medium text-muted"
        >
          {{ t('marketing.home.storyEyebrow') }}
        </span>
        <h2 class="story-title mt-4 font-semibold tracking-tight text-ink">
          {{ t('marketing.home.storyTitle') }}
        </h2>
      </div>

      <div class="surface mt-8 overflow-hidden sm:mt-10 lg:mt-12" data-aos="fade-up" data-aos-delay="100">
        <StepperTabs
          :steps="STEPS"
          :current="current"
          panel-id="story-panel"
          id-prefix="story"
          :label="t('marketing.home.storyEyebrow')"
          :reduced="reduced"
          @select="selectTab"
        />

        <div
          id="story-panel"
          role="tabpanel"
          :aria-labelledby="`story-tab-${current}`"
          class="grid min-w-0 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center lg:gap-10 lg:p-10"
        >
          <!-- Stage first in the DOM so the visual sits above the text on mobile. -->
          <StepperPreview
            class="mx-auto w-full max-w-[34rem] min-w-0 lg:order-2 lg:max-w-none"
            :step-id="step.id"
            :direction="direction"
          />

          <div class="min-w-0 lg:order-1">
            <span
              class="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring sm:size-12"
            >
              <component :is="step.icon" class="size-5 sm:size-6" aria-hidden="true" />
            </span>
            <p
              class="story-caption mt-4 uppercase tracking-wide text-muted"
              :aria-live="live"
            >
              {{ counter }}
            </p>
            <h3 class="story-step-title mt-1 font-semibold text-ink">{{ t(step.titleKey) }}</h3>
            <p class="story-body mt-2 text-muted">{{ t(step.bodyKey) }}</p>

            <!-- Prev / next, plus the visible autoplay control. -->
            <HomeStoryControls
              class="mt-6 lg:mt-8"
              :current="current"
              :total="STEPS.length"
              :user-paused="userPaused"
              :reduced="reduced"
              :running="running"
              :progress-key="progressKey"
              :duration-ms="durationMs"
              @previous="previous"
              @next="next"
              @toggle="toggleUserPause"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/*
 * Fluid type, clamped rather than breakpoint-patched. The floor keeps body and
 * caption text at 14px; the ceiling stops it from becoming display copy.
 */
.story-title {
  font-size: clamp(1.875rem, 1.45rem + 1.5vw, 2.75rem);
  line-height: 1.12;
  letter-spacing: -0.025em;
}

.story-step-title {
  font-size: clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem);
  line-height: 1.3;
  letter-spacing: -0.012em;
}

.story-caption {
  font-size: clamp(0.875rem, 0.84rem + 0.12vw, 0.9375rem);
  line-height: 1.45;
}

.story-body {
  font-size: clamp(0.9375rem, 0.9rem + 0.18vw, 1.0625rem);
  line-height: 1.6;
  /* The longest step body (4 lines on a 320px phone) reserves the space. */
  min-height: 6.5rem;
}

@media (min-width: 640px) {
  .story-body {
    min-height: 5rem;
  }
}

@media (min-width: 1024px) {
  .story-body {
    min-height: 5.5rem;
  }
}
</style>
