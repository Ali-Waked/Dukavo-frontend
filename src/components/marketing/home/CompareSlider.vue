<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, GripVertical } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useReducedMotion } from '@/composables/useReducedMotion'

/**
 * Before / after comparison, revealed by dragging the divider.
 *
 * Both panels are absolute `inset-0` layers — the "after" view is the opaque
 * base and the "before" view sits on top, clipped from the inline-end side. The
 * slider therefore never changes a width, a grid or a flex basis: the two
 * panels keep the exact size of the stage at every position, and their content
 * stays centred where it was. Only the clip and the handle move.
 *
 * `pos` is the percentage of the "before" side visible from the inline-start
 * edge. The position is published once as `--pos` on the stage; the clip, the
 * handle and the RTL mirroring all read that variable, so they can never drift
 * apart.
 *
 * Pointer capture keeps a drag alive outside the stage, `requestAnimationFrame`
 * limits updates to one per frame, and `touch-action: pan-y` leaves vertical
 * page scrolling to the browser. The divider is also the keyboard control, with
 * a spoken value and a one-time hint that walks the handle to 35%, 65% and back
 * to 50% without touching the emitted value.
 */
const props = withDefaults(
  defineProps<{
    modelValue?: number
    beforeLabel?: string
    afterLabel?: string
    beforeTitle?: string
    afterTitle?: string
  }>(),
  {
    modelValue: 50,
    beforeLabel: undefined,
    afterLabel: undefined,
    beforeTitle: undefined,
    afterTitle: undefined,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

const { t, dir } = useI18n()
const reduced = useReducedMotion()

function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

const pos = ref(clamp(props.modelValue))
const stage = ref<HTMLElement | null>(null)
const handle = ref<HTMLElement | null>(null)
const dragging = ref(false)
const smooth = ref(false)
const hintPos = ref<number | null>(null)

/** The hint is visual only; the emitted value stays wherever the visitor left it. */
const displayPos = computed(() => hintPos.value ?? pos.value)

const stageStyle = computed<Record<string, string>>(() => ({
  '--pos': String(displayPos.value),
}))

const valueText = computed(() =>
  t('marketing.home.compareValue', {
    before: pos.value,
    after: 100 - pos.value,
  }),
)

const animated = computed(() => smooth.value && !dragging.value && hintPos.value === null)

watch(
  () => props.modelValue,
  (value) => {
    if (dragging.value) return
    pos.value = clamp(value)
  },
)

function setPos(value: number): void {
  const next = clamp(value)

  if (next === pos.value) return

  pos.value = next
  emit('update:modelValue', next)
}

/* --------------------------------------------------------------------------
 * Pointer
 * ------------------------------------------------------------------------ */

let activePointer: number | null = null
let pointerStartX = 0
let pointerMoved = false
let pendingX = 0
let pointerFrame = 0

function positionFromPointer(clientX: number): void {
  const rect = stage.value?.getBoundingClientRect()

  if (!rect || rect.width === 0) return

  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  setPos((dir.value === 'rtl' ? 1 - ratio : ratio) * 100)
}

function queuePointer(clientX: number): void {
  pendingX = clientX

  if (pointerFrame !== 0) return

  pointerFrame = requestAnimationFrame(() => {
    pointerFrame = 0
    positionFromPointer(pendingX)
  })
}

function cancelPointerFrame(): void {
  if (pointerFrame === 0) return

  cancelAnimationFrame(pointerFrame)
  pointerFrame = 0
}

function onPointerDown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return

  cancelHint()

  activePointer = event.pointerId
  pointerStartX = event.clientX
  pointerMoved = false

  stage.value?.setPointerCapture(event.pointerId)
  handle.value?.focus({ preventScroll: true })

  // A click (no drag) is a jump, so it earns the short transition.
  pulseSmooth()
  positionFromPointer(event.clientX)
}

function onPointerMove(event: PointerEvent): void {
  if (event.pointerId !== activePointer) return

  if (!pointerMoved && Math.abs(event.clientX - pointerStartX) > 3) {
    pointerMoved = true
    dragging.value = true
    stopSmooth()
  }

  queuePointer(event.clientX)
}

function endPointer(event: PointerEvent): void {
  if (event.pointerId !== activePointer) return

  cancelPointerFrame()
  positionFromPointer(event.clientX)

  const pointerId = activePointer
  activePointer = null
  dragging.value = false
  pointerMoved = false

  if (pointerId !== null && stage.value?.hasPointerCapture(pointerId)) {
    stage.value.releasePointerCapture(pointerId)
  }
}

/* --------------------------------------------------------------------------
 * Keyboard
 * ------------------------------------------------------------------------ */

function onKeydown(event: KeyboardEvent): void {
  const step = event.shiftKey ? 10 : 5
  let next = pos.value

  switch (event.key) {
    case 'ArrowRight':
      next += dir.value === 'rtl' ? -step : step
      break
    case 'ArrowLeft':
      next += dir.value === 'rtl' ? step : -step
      break
    case 'ArrowUp':
      next += step
      break
    case 'ArrowDown':
      next -= step
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = 100
      break
    default:
      return
  }

  event.preventDefault()
  cancelHint()
  pulseSmooth()
  setPos(next)
}

/* --------------------------------------------------------------------------
 * Transitions — only for keyboard and click jumps, never while dragging
 * ------------------------------------------------------------------------ */

let smoothTimer: ReturnType<typeof setTimeout> | null = null

function pulseSmooth(): void {
  smooth.value = true

  if (smoothTimer !== null) clearTimeout(smoothTimer)

  smoothTimer = setTimeout(() => {
    smooth.value = false
    smoothTimer = null
  }, 220)
}

function stopSmooth(): void {
  smooth.value = false

  if (smoothTimer !== null) {
    clearTimeout(smoothTimer)
    smoothTimer = null
  }
}

/* --------------------------------------------------------------------------
 * One-time hint: 50 → 35 → 65 → 50
 * ------------------------------------------------------------------------ */

const HINT_DURATION = 1700

let hintFrame = 0
let hintStart = 0
let hintDone = false

function easeInOut(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - (-2 * value + 2) ** 2 / 2
}

function hintValueAt(progress: number): number {
  if (progress < 0.22) return 50 - 15 * easeInOut(progress / 0.22)
  if (progress < 0.72) return 35 + 30 * easeInOut((progress - 0.22) / 0.5)
  return 65 - 15 * easeInOut((progress - 0.72) / 0.28)
}

function stepHint(now: number): void {
  if (hintStart === 0) hintStart = now

  const progress = Math.min(1, (now - hintStart) / HINT_DURATION)
  hintPos.value = Math.round(hintValueAt(progress) * 10) / 10

  if (progress < 1) {
    hintFrame = requestAnimationFrame(stepHint)
    return
  }

  hintFrame = 0
  hintPos.value = null
}

function startHint(): void {
  if (hintDone || reduced.value) return

  hintDone = true
  hintStart = 0
  hintFrame = requestAnimationFrame(stepHint)
}

function cancelHint(): void {
  hintDone = true
  hintPos.value = null

  if (hintFrame !== 0) {
    cancelAnimationFrame(hintFrame)
    hintFrame = 0
  }

  hintObserver?.disconnect()
  hintObserver = null
}

/* --------------------------------------------------------------------------
 * Lifecycle
 * ------------------------------------------------------------------------ */

let hintObserver: IntersectionObserver | null = null

onMounted(() => {
  if (reduced.value || typeof IntersectionObserver === 'undefined') {
    if (!reduced.value) startHint()
    return
  }

  hintObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return

      hintObserver?.disconnect()
      hintObserver = null
      startHint()
    },
    { threshold: 0.6 },
  )

  if (stage.value) hintObserver.observe(stage.value)
})

onBeforeUnmount(() => {
  cancelPointerFrame()
  cancelHint()
  stopSmooth()
})
</script>

<template>
  <div
    ref="stage"
    :dir="dir"
    class="compare-stage relative isolate aspect-[4/5] min-h-[360px] w-full touch-pan-y overflow-hidden rounded-2xl border border-line shadow-md select-none sm:aspect-[4/3] lg:aspect-[16/9]"
    :class="[dragging ? 'cursor-grabbing' : 'cursor-ew-resize', animated ? 'compare-smooth' : '']"
    :style="stageStyle"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="endPointer"
    @pointercancel="endPointer"
    @lostpointercapture="endPointer"
    @dragstart.prevent
  >
    <!--
      After: the opaque base. It always fills the stage; the before layer above
      is clipped to reveal it from the inline-end side.
    -->
    <div class="compare-after absolute inset-0 bg-surface">
      <div class="absolute start-3 end-3 top-3 z-10 flex items-start justify-end">
        <div v-if="afterLabel || afterTitle" class="flex max-w-[70%] flex-col items-end gap-1 text-end">
          <span
            v-if="afterLabel"
            class="inline-flex rounded-full border border-brand-soft bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-ink shadow-xs sm:text-sm"
          >
            {{ afterLabel }}
          </span>
          <p v-if="afterTitle" class="line-clamp-2 text-xs font-medium text-ink/90 sm:text-sm">
            {{ afterTitle }}
          </p>
        </div>
      </div>

      <div class="flex h-full w-full items-center justify-center p-3 pt-16 sm:p-5 sm:pt-18 md:p-8 md:pt-20">
        <slot name="after" />
      </div>
    </div>

    <!--
      Before: the top layer, clipped against the same `--pos` the handle uses.
      Its background is opaque, so it also hides the after badge once it covers
      the trailing corner.
    -->
    <div class="compare-before absolute inset-0 bg-canvas">
      <div class="absolute start-3 end-3 top-3 z-10 flex items-start justify-start">
        <div v-if="beforeLabel || beforeTitle" class="flex max-w-[70%] flex-col items-start gap-1">
          <span
            v-if="beforeLabel"
            class="inline-flex rounded-full border border-line bg-surface/95 px-2.5 py-1 text-xs font-semibold text-muted shadow-xs backdrop-blur-sm sm:text-sm"
          >
            {{ beforeLabel }}
          </span>
          <p v-if="beforeTitle" class="line-clamp-2 text-xs font-medium text-ink/90 sm:text-sm">
            {{ beforeTitle }}
          </p>
        </div>
      </div>

      <div class="flex h-full w-full items-center justify-center p-3 pt-16 sm:p-5 sm:pt-18 md:p-8 md:pt-20">
        <slot name="before" />
      </div>
    </div>

    <!-- Divider + knob: the slider control, clamped inside the rounded card. -->
    <div
      ref="handle"
      role="slider"
      tabindex="0"
      aria-orientation="horizontal"
      :aria-label="t('marketing.home.compareSlider')"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="pos"
      :aria-valuetext="valueText"
      class="compare-handle absolute inset-y-0 z-20 w-11 cursor-ew-resize touch-pan-y focus-visible:outline-none"
      @keydown="onKeydown"
      @focus="cancelHint"
    >
      <span class="compare-line absolute inset-y-0 start-1/2 w-0.5 bg-brand-700" aria-hidden="true" />
      <span class="handle-glow absolute inset-y-6 start-1/2 w-6 -translate-x-1/2 rounded-full bg-brand-soft/40 blur-md rtl:translate-x-1/2" aria-hidden="true" />
      <span
        class="knob absolute inset-x-0 top-1/2 mx-auto grid size-11 -translate-y-1/2 place-items-center rounded-full border-2 border-brand-700 bg-surface text-brand-700 shadow-md"
        aria-hidden="true"
      >
        <span class="drag-hints pointer-events-none absolute -inset-x-4 inset-y-0 flex items-center justify-between px-0.5 text-brand-700/70">
          <ChevronLeft class="hint-arrow size-3.5" />
          <ChevronRight class="hint-arrow size-3.5" />
        </span>
        <GripVertical class="relative z-[1] size-5" />
      </span>
    </div>
  </div>
</template>

<style scoped>
/*
 * `--pos` is the single source of truth. The before layer keeps the full width
 * of the stage and is clipped from the inline-end side, so at 0 it disappears
 * behind the after layer and at 100 it covers it completely.
 */
.compare-before {
  clip-path: inset(0 calc(100% - var(--pos) * 1%) 0 0);
}

[dir='rtl'] .compare-before {
  clip-path: inset(0 0 0 calc(100% - var(--pos) * 1%));
}

/*
 * The handle's centre follows the same percentage. `1.375rem` is half of the
 * 44px handle: clamping the inline-start offset keeps the knob fully inside the
 * card at 0 and 100, where a plain percentage would clip it against the
 * container's `overflow-hidden`. The translate centres it, mirrored for RTL.
 */
.compare-handle {
  inset-inline-start: clamp(1.375rem, calc(var(--pos) * 1%), calc(100% - 1.375rem));
  translate: -50% 0;
}

[dir='rtl'] .compare-handle {
  translate: 50% 0;
}

/* Half the 2px line, so its centre sits exactly on the handle's centre line. */
.compare-line {
  margin-inline-start: -1px;
}

.compare-smooth .compare-before {
  transition: clip-path 160ms var(--ease-out-quart);
}

.compare-smooth .compare-handle {
  transition: inset-inline-start 160ms var(--ease-out-quart);
}

.knob {
  transition:
    box-shadow 150ms var(--ease-standard),
    transform 150ms var(--ease-standard);
}

.compare-handle:hover .knob,
.compare-stage.cursor-grabbing .knob {
  box-shadow:
    0 0 0 6px var(--brand-ring),
    var(--elev-md);
}

.compare-handle:focus-visible .knob {
  box-shadow:
    0 0 0 4px var(--brand-ring),
    var(--elev-md);
}

.hint-arrow {
  opacity: 0.85;
  animation: hint-nudge 1.8s ease-in-out infinite;
}
.hint-arrow:last-child {
  animation-delay: 0.9s;
}
@keyframes hint-nudge {
  0%, 100% { transform: translateX(0); opacity: 0.55; }
  50% { transform: translateX(-1px); opacity: 1; }
}
.hint-arrow:last-child {
  animation-name: hint-nudge-r;
}
@keyframes hint-nudge-r {
  0%, 100% { transform: translateX(0); opacity: 0.55; }
  50% { transform: translateX(1px); opacity: 1; }
}
.handle-glow {
  opacity: 0.7;
}

@media (prefers-reduced-motion: reduce) {
  .compare-smooth .compare-before,
  .compare-smooth .compare-handle,
  .knob,
  .hint-arrow {
    transition: none;
    animation: none;
  }
}
</style>
