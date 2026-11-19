<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from '@/i18n'
import { useAutoplay } from '@/composables/useAutoplay'
import { Pause, Play } from '@/components/icons'
import AppLogo from '@/components/ui/AppLogo.vue'
import { ORDER_JOURNEY, type OrderJourneyStage } from './orderJourney'

/**
 * The order journey, as a marketing illustration for the sign-in aside.
 *
 * Five storytelling stations orbit the Dukavo mark: a conversation becomes an
 * order, stock is prepared, the team delivers, and the order completes. These
 * labels are illustrative copy, not the product's order-status vocabulary.
 *
 * Motion is one controlled timeline (1.5 s per station) owned by
 * `useAutoplay`, which already pauses off-screen, on a hidden tab, on hover or
 * keyboard focus, and never starts for reduced-motion visitors. The orbit
 * itself is CSS-only. The whole animated composition is hidden from assistive
 * technology; the same five stages are exposed once as a static ordered list,
 * so nobody has to sit through a rotating caption to read them.
 */

/** Radius of the station ring, in viewBox units. */
const RADIUS = 36

const STAGES = ORDER_JOURNEY

const { t, dir } = useI18n()
const rootEl = ref<HTMLElement | null>(null)

const { current, running, reduced, userPaused, toggleUserPause } = useAutoplay(STAGES.length, {
  durationMs: 1500,
  container: rootEl,
})

const activeStage = computed<OrderJourneyStage>(
  () => STAGES[current.value] ?? (STAGES[0] as OrderJourneyStage),
)

/**
 * Station positions around the centre. In Arabic the journey runs the other
 * way round, so the whole diagram — arrows included — mirrors rather than
 * forcing the reader to follow a left-to-right path in an RTL layout.
 */
const geometry = computed(() => {
  const direction = dir.value === 'rtl' ? -1 : 1
  const step = (Math.PI * 2) / STAGES.length

  return STAGES.map((_, index) => {
    const angle = -Math.PI / 2 + index * step * direction
    return {
      angle,
      x: 50 + Math.cos(angle) * RADIUS,
      y: 50 + Math.sin(angle) * RADIUS,
    }
  })
})

/**
 * Arcs stop short of the icons so the arrowhead lands in the gap before the
 * next station instead of disappearing under it.
 */
const ARROW_GAP = 0.2

const arcs = computed(() => {
  const sweep = dir.value === 'rtl' ? 0 : 1
  const direction = dir.value === 'rtl' ? -1 : 1
  const points = geometry.value
  const step = (Math.PI * 2) / STAGES.length

  const toPoint = (angle: number): { x: number; y: number } => ({
    x: 50 + Math.cos(angle) * RADIUS,
    y: 50 + Math.sin(angle) * RADIUS,
  })

  return points.map((point, index) => {
    const start = toPoint(point.angle + ARROW_GAP * direction)
    const end = toPoint(point.angle + (step - ARROW_GAP) * direction)
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 0 ${sweep} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
  })
})

/** The animation highlights the leg leaving the active station. */
const flowArc = computed(() => arcs.value[current.value] ?? '')

function stationStyle(index: number): Record<string, string> {
  const point = geometry.value[index]
  return {
    left: `${point?.x ?? 50}%`,
    top: `${point?.y ?? 50}%`,
  }
}

function labelPosition(index: number): string {
  return (geometry.value[index]?.y ?? 0) > 55 ? 'bottom-full mb-2.5' : 'top-full mt-2.5'
}

const markerId = `order-journey-arrow-${useId()}`

function stationClass(index: number): string {
  return index === current.value
    ? 'border-accent-400/70 bg-brand-600/40 text-white shadow-lg shadow-slate-950/40'
    : 'border-white/15 bg-white/5 text-brand-100/85'
}

function labelClass(index: number): string {
  return index === current.value ? 'text-white' : 'text-brand-100/80'
}
</script>

<template>
  <div
    ref="rootEl"
    class="order-lifecycle flex h-full flex-col overflow-y-auto px-8 py-8 xl:px-12 xl:py-10"
    :class="{ 'is-paused': !running }"
  >
    <!-- `my-auto` centres the composition in a tall panel and, unlike
         `justify-center`, leaves the top reachable once the panel is too short
         and the column starts to scroll. -->
    <div class="my-auto w-full">
      <header class="mx-auto w-full max-w-md text-center">
        <span class="eyebrow">{{ t('auth.loginAsideEyebrow') }}</span>
        <h2 class="mt-3 text-[clamp(1.5rem,1.2rem_+_1vw,2rem)] leading-tight font-semibold tracking-tight text-white">
          {{ t('auth.loginAsideTitle') }}
        </h2>
        <p class="mx-auto mt-2.5 max-w-sm text-small leading-relaxed text-brand-100/80">
          {{ t('auth.loginAsideBody') }}
        </p>
      </header>

      <!-- Animated diagram. The same information is repeated for AT below. -->
      <div class="orbit-frame relative mx-auto mt-8 w-full" aria-hidden="true">
        <div class="orbit-glow pointer-events-none absolute inset-[14%] rounded-full" />

        <!-- Orbit rings: one static, one slowly rotating with a lime marker. -->
        <div class="pointer-events-none absolute inset-[8%] rounded-full border border-white/8" />
        <div class="orbit-spin pointer-events-none absolute inset-[17%] rounded-full border border-dashed border-white/10">
          <span class="absolute left-1/2 top-0 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-400 shadow-[0_0_12px_2px] shadow-accent-400/40" />
        </div>

        <svg
          class="absolute inset-0 size-full overflow-visible"
          viewBox="0 0 100 100"
          fill="none"
          focusable="false"
          aria-hidden="true"
        >
          <defs>
            <marker
              :id="markerId"
              markerWidth="4.5"
              markerHeight="4.5"
              refX="3.4"
              refY="2.25"
              orient="auto"
            >
              <path d="M0 0.5 L3.6 2.25 L0 4 Z" class="orbit-arrow-head" />
            </marker>
          </defs>

          <path
            v-for="(arc, index) in arcs"
            :key="`base-${index}`"
            :d="arc"
            class="orbit-arc"
            pathLength="100"
            vector-effect="non-scaling-stroke"
          />

          <path
            v-if="!reduced"
            :key="`flow-${current}`"
            :d="flowArc"
            class="orbit-flow"
            pathLength="100"
            vector-effect="non-scaling-stroke"
            :marker-end="`url(#${markerId})`"
          />
        </svg>

        <!-- Centre: the workspace the loop feeds. -->
        <div class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <span class="orbit-core-ring pointer-events-none absolute inset-0 rounded-full border border-accent-400/20" />
          <div class="relative grid size-20 place-items-center rounded-full border border-white/15 bg-white shadow-xl shadow-slate-950/50 xl:size-24">
            <AppLogo variant="icon" :height="40" class-name="size-10 object-contain xl:size-12" />
          </div>
        </div>

        <!-- Stations. The label flips above the icon on the lower half so it
             never runs past the bottom of the composition. -->
        <div
          v-for="(stage, index) in STAGES"
          :key="stage.id"
          class="absolute"
          :style="stationStyle(index)"
        >
          <div class="relative -translate-x-1/2 -translate-y-1/2">
            <span
              v-if="index === current && !reduced"
              class="orbit-pulse pointer-events-none absolute -inset-2 rounded-full border border-accent-400/40"
            />
            <span
              class="relative grid size-12 place-items-center rounded-full border transition-colors duration-300 xl:size-14"
              :class="stationClass(index)"
            >
              <component :is="stage.icon" class="size-5 xl:size-6" :stroke-width="1.75" />
            </span>
          </div>

          <span
            class="absolute left-0 w-[6.5rem] -translate-x-1/2 text-center text-[0.75rem] leading-snug font-medium transition-colors duration-300 xl:w-28 xl:text-[0.8125rem]"
            :class="[labelClass(index), labelPosition(index)]"
          >
            {{ t(stage.labelKey) }}
          </span>
        </div>
      </div>

      <!-- Active station caption. Fixed height so the rotating copy never moves
           the illustration while somebody is trying to sign in. -->
      <div class="mx-auto mt-6 min-h-20 w-full max-w-sm text-center" aria-hidden="true">
        <template v-if="!reduced">
          <Transition name="stage-fade" mode="out-in">
            <div :key="activeStage.id">
              <p class="eyebrow">
                {{ t('auth.loginJourneyStep', { current: current + 1, total: STAGES.length }) }}
              </p>
              <p class="mt-1.5 text-h4 font-semibold text-white">{{ t(activeStage.labelKey) }}</p>
              <p class="mt-1 text-small leading-relaxed text-brand-100/80">
                {{ t(activeStage.bodyKey) }}
              </p>
            </div>
          </Transition>
        </template>
        <template v-else>
          <p class="eyebrow">{{ t('auth.loginAsideEyebrow') }}</p>
          <p class="mt-1.5 text-small leading-relaxed text-brand-100/80">
            {{ t('auth.loginAsideStatic') }}
          </p>
        </template>
      </div>

      <!-- The stages, once, in reading order rather than rotating captions. -->
      <ol class="sr-only">
        <li v-for="stage in STAGES" :key="`sr-${stage.id}`">
          <strong>{{ t(stage.labelKey) }}</strong> — {{ t(stage.bodyKey) }}
        </li>
      </ol>

      <!-- WCAG 2.2.2: anything that moves on its own for more than five seconds
           offers a keyboard-reachable way to stop it. Hidden for reduced-motion
           visitors, who never get a running timeline. -->
      <div v-if="!reduced" class="mt-4 flex justify-center">
        <button
          type="button"
          class="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 text-caption font-medium text-brand-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-400"
          @click="toggleUserPause"
        >
          <component :is="userPaused ? Play : Pause" class="size-3.5" aria-hidden="true" />
          {{ userPaused ? t('auth.loginAsidePlay') : t('auth.loginAsidePause') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/*
 * `.eyebrow` lives unlayered in typography.css, so Tailwind colour utilities
 * cannot override its muted colour. The scoped selector carries the component
 * attribute and wins, which the deep panel needs for contrast; Arabic also
 * drops the Latin tracking rather than spacing joined letters.
 */
.eyebrow {
  color: var(--color-brand-300);
}

[dir='rtl'] .eyebrow {
  letter-spacing: normal;
}

/* Scale the circle by the shorter viewport edge so a short laptop screen
   never pushes the form or the caption out of the panel. */
.orbit-frame {
  width: min(100%, 34rem, 52vh);
  aspect-ratio: 1;
}

.orbit-glow {
  background: radial-gradient(
    circle at 50% 50%,
    color-mix(in srgb, var(--color-accent-400) 10%, transparent) 0%,
    color-mix(in srgb, var(--color-brand-500) 14%, transparent) 45%,
    transparent 70%
  );
}

.orbit-spin {
  animation: orbit-spin 28s linear infinite;
}

.orbit-arc {
  stroke: rgb(255 255 255 / 0.13);
  stroke-width: 1.1;
  stroke-linecap: round;
  stroke-dasharray: 2.2 3.4;
}

.orbit-flow {
  stroke: var(--color-accent-400);
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-dasharray: 1.1 2.6;
  animation: orbit-flow 0.7s linear infinite;
}

.orbit-arrow-head {
  fill: var(--color-accent-400);
}

.orbit-core-ring {
  animation: orbit-core 3.2s var(--ease-standard) infinite;
}

.orbit-pulse {
  animation: orbit-pulse 1.5s var(--ease-out-quart) infinite;
}

/* Hovering or focusing the panel pauses the stage timeline; freeze the CSS
   flourishes with it so the whole composition holds still as one image. */
.is-paused .orbit-spin,
.is-paused .orbit-core-ring,
.is-paused .orbit-pulse,
.is-paused .orbit-flow {
  animation-play-state: paused;
}

.stage-fade-enter-active,
.stage-fade-leave-active {
  transition:
    opacity var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);
}

.stage-fade-enter-from {
  opacity: 0;
  transform: translateY(4px);
}

.stage-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@keyframes orbit-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes orbit-flow {
  to {
    stroke-dashoffset: -3.7;
  }
}

@keyframes orbit-core {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.45;
  }
  50% {
    transform: scale(1.12);
    opacity: 0.9;
  }
}

@keyframes orbit-pulse {
  0% {
    opacity: 0.7;
    transform: scale(0.9);
  }
  70% {
    opacity: 0;
    transform: scale(1.45);
  }
  100% {
    opacity: 0;
    transform: scale(1.45);
  }
}
</style>
