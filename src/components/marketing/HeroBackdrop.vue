<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useInView } from '@/composables/useInView'

export interface HeroBackdropCircle {
  /** Tailwind classes for position/size/color/blur, e.g. "absolute -end-28 top-24 size-80 rounded-full bg-accent-400/10 blur-3xl" */
  class: string
  /** Animation duration in seconds (20–40). If omitted, a default is assigned by index. */
  duration?: number
  /** Animation delay in seconds (negative allowed for phase offset). */
  delay?: number
  /** Scale breathing range factor, e.g. 1.08 means scale 1 -> 1.08 -> 1. */
  breathe?: number
}

const props = withDefaults(
  defineProps<{
    /** Optional top gradient strip (matches existing pages). */
    showGradient?: boolean
    /** Gradient extra classes */
    gradientClass?: string
    /** Optional grid overlay */
    showGrid?: boolean
    gridClass?: string
    /** Decorative circles */
    circles?: HeroBackdropCircle[]
  }>(),
  {
    showGradient: true,
    gradientClass: 'absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-brand-100/50 to-transparent dark:from-brand-700/20',
    showGrid: false,
    gridClass: 'hero-grid absolute inset-x-0 top-0 h-[34rem] opacity-60',
    circles: () => [],
  },
)

const { el, inView } = useInView<HTMLElement>({ threshold: 0.01, rootMargin: '100px' })
const isTabVisible = ref(true)
const prefersReducedMotion = ref(false)

let motionQuery: MediaQueryList | null = null
function onMotionChange(e: MediaQueryListEvent | MediaQueryList) {
  prefersReducedMotion.value = 'matches' in e ? e.matches : (e as MediaQueryList).matches
}

function onVisibility() {
  isTabVisible.value = document.visibilityState === 'visible'
}

const shouldAnimate = () => inView.value && isTabVisible.value && !prefersReducedMotion.value

onMounted(() => {
  isTabVisible.value = document.visibilityState === 'visible'
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    onMotionChange(motionQuery)
    motionQuery.addEventListener?.('change', onMotionChange as (e: MediaQueryListEvent) => void)
  }
  document.addEventListener('visibilitychange', onVisibility)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  if (motionQuery) {
    motionQuery.removeEventListener?.('change', onMotionChange as (e: MediaQueryListEvent) => void)
    motionQuery = null
  }
})

function circleStyle(circle: HeroBackdropCircle, index: number) {
  const duration = circle.duration ?? (28 + index * 7) // 28,35,...
  const delay = circle.delay ?? (index === 0 ? -5 : index === 1 ? -18 : -10 * index)
  const breathe = circle.breathe ?? 1.06
  const animate = shouldAnimate()
  return {
    animationDuration: `${Math.min(40, Math.max(20, duration))}s`,
    animationDelay: `${delay}s`,
    ['--hero-breathe' as string]: String(breathe),
    animationPlayState: animate ? 'running' : 'paused',
  }
}
</script>

<template>
  <div ref="el" class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
    <div v-if="showGradient" :class="gradientClass" />
    <div
      v-for="(circle, i) in circles"
      :key="i"
      :class="['hero-backdrop-circle', circle.class]"
      :style="circleStyle(circle, i)"
    />
    <div v-if="showGrid" :class="gridClass" />
  </div>
</template>

<style scoped>
.hero-backdrop-circle {
  will-change: transform;
  animation-name: hero-drift-breathe;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  animation-direction: alternate;
}

@keyframes hero-drift-breathe {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  33% {
    transform: translate3d(12px, -18px, 0) scale(calc(1 + (var(--hero-breathe, 1.06) - 1) * 0.6));
  }
  66% {
    transform: translate3d(-10px, 10px, 0) scale(var(--hero-breathe, 1.06));
  }
  100% {
    transform: translate3d(8px, -8px, 0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-backdrop-circle {
    animation: none !important;
    transform: none !important;
  }
}
</style>
