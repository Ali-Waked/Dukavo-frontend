<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeftRight, CheckCircle2, MessageCircle, Package, ShoppingCart, Users } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'

/**
 * Before / after comparison, revealed by dragging the divider.
 *
 * Both layers are the full size of the stage and the top one is revealed with a
 * `clip-path`, so nothing is re-flowed or squashed while the handle moves. The
 * stage follows the reading direction: "Before" is on the leading edge (left in
 * English, right in Arabic) and the tidied Dukavo view sits on the trailing
 * edge. `pos` is the percentage of the "Before" side that is visible, which is
 * why the physical clip and handle are mirrored in RTL instead of forcing the
 * whole stage into LTR.
 *
 * Pointer capture keeps a drag alive outside the stage, while `touch-action:
 * pan-y` leaves vertical page scrolling to the browser. The divider itself is
 * the slider: focusable, with arrow keys and a spoken value.
 */

const { t, dir } = useI18n()

const pos = ref(50)
const stage = ref<HTMLElement | null>(null)
const handle = ref<HTMLElement | null>(null)
const dragging = ref(false)
let activePointer: number | null = null

const BEFORE_NOTES: { key: MessageKey; rotate: string }[] = [
  { key: 'marketing.home.compareNote1', rotate: '-rotate-1 md:-rotate-2' },
  { key: 'marketing.home.compareNote2', rotate: 'rotate-1' },
  { key: 'marketing.home.compareNote3', rotate: 'rotate-1 md:rotate-2' },
  { key: 'marketing.home.compareNote4', rotate: '-rotate-1' },
]

const AFTER_ROWS = computed(() => [
  { icon: MessageCircle, label: t('marketing.home.demoSource'), value: t('marketing.home.demoWhatsapp') },
  { icon: Users, label: t('marketing.home.demoIdentified'), value: t('marketing.home.demoCustomerAhmed') },
  { icon: ShoppingCart, label: t('marketing.home.demoPreviousOrders'), value: '12' },
  { icon: Package, label: t('marketing.home.demoStockAlert'), value: `${t('marketing.home.demoProductJacket')} · 12` },
])

const afterStyle = computed(() => ({
  clipPath:
    dir.value === 'rtl'
      ? `inset(0 ${pos.value}% 0 0)`
      : `inset(0 0 0 ${pos.value}%)`,
}))

const handleStyle = computed(() => ({
  left: dir.value === 'rtl' ? `${100 - pos.value}%` : `${pos.value}%`,
}))

const valueText = computed(() =>
  t('marketing.home.compareValue', { before: pos.value, after: 100 - pos.value }),
)

function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

function positionFromPointer(clientX: number): void {
  const rect = stage.value?.getBoundingClientRect()

  if (!rect || rect.width === 0) {
    return
  }

  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  pos.value = clamp((dir.value === 'rtl' ? 1 - ratio : ratio) * 100)
}

function startDrag(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) {
    return
  }

  activePointer = event.pointerId
  dragging.value = true
  stage.value?.setPointerCapture(event.pointerId)
  handle.value?.focus({ preventScroll: true })
  positionFromPointer(event.clientX)
}

function moveDrag(event: PointerEvent): void {
  if (!dragging.value || event.pointerId !== activePointer) {
    return
  }

  positionFromPointer(event.clientX)
}

function endDrag(event: PointerEvent): void {
  if (event.pointerId !== activePointer) {
    return
  }

  if (stage.value?.hasPointerCapture(event.pointerId)) {
    stage.value.releasePointerCapture(event.pointerId)
  }

  activePointer = null
  dragging.value = false
}

function onKeydown(event: KeyboardEvent): void {
  const step = event.shiftKey ? 10 : 1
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
    case 'PageUp':
      next += 10
      break
    case 'PageDown':
      next -= 10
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
  pos.value = clamp(next)
}
</script>

<template>
  <section class="py-16 md:py-24">
    <div class="mx-auto max-w-6xl px-4 md:px-6">
      <div class="mx-auto max-w-xl text-center" data-aos="fade-up">
        <span
          class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-muted"
        >
          {{ t('marketing.home.compareEyebrow') }}
        </span>
        <h2 class="mt-4 text-h1 font-semibold tracking-tight text-ink">
          {{ t('marketing.home.compareTitle') }}
        </h2>
      </div>

      <div class="relative mt-10" data-aos="fade-up" data-aos-delay="100">
        <div
          ref="stage"
          :dir="dir"
          class="compare-stage relative h-[360px] touch-pan-y select-none overflow-hidden rounded-2xl border border-line shadow-md sm:h-[380px] md:h-[420px]"
          :class="dragging ? 'cursor-grabbing' : 'cursor-ew-resize'"
          @pointerdown="startDrag"
          @pointermove="moveDrag"
          @pointerup="endDrag"
          @pointercancel="endDrag"
          @lostpointercapture="endDrag"
        >
          <!-- Before (leading edge, read first) -->
          <div class="absolute inset-0 bg-canvas">
            <div class="absolute inset-y-0 start-0 flex w-1/2 items-center justify-center p-2.5 sm:p-5 md:p-8">
              <div :dir="dir" class="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 md:gap-3">
                <span
                  v-for="note in BEFORE_NOTES"
                  :key="note.key"
                  class="rounded-lg border border-dashed border-line-strong bg-warning-soft px-2.5 py-2 text-caption leading-snug text-warning-ink shadow-xs break-words md:px-3.5 md:py-3 md:text-small"
                  :class="note.rotate"
                >
                  {{ t(note.key) }}
                </span>
              </div>
            </div>
            <span
              class="absolute start-2.5 top-2.5 rounded-full border border-line bg-surface px-2.5 py-1 text-caption font-semibold text-muted shadow-xs md:start-3 md:top-3"
            >
              {{ t('marketing.home.compareBefore') }}
            </span>
          </div>

          <!-- After (trailing edge, revealed by the handle) -->
          <div
            class="absolute inset-0 bg-surface"
            :class="dragging ? '' : 'transition-[clip-path] duration-150 ease-out'"
            :style="afterStyle"
          >
            <div class="absolute inset-y-0 end-0 flex w-1/2 items-center justify-center p-2.5 sm:p-5 md:p-8">
              <div
                :dir="dir"
                class="w-full max-w-sm space-y-1.5 rounded-lg border border-line bg-canvas p-2.5 shadow-xs sm:space-y-2.5 sm:rounded-xl sm:p-4"
              >
                <div
                  v-for="row in AFTER_ROWS"
                  :key="row.label"
                  class="rounded-md bg-surface px-2 py-1.5 shadow-xs sm:flex sm:items-center sm:justify-between sm:gap-3 sm:rounded-lg sm:px-3 sm:py-2.5"
                >
                  <span class="flex min-w-0 items-center gap-1.5 text-caption text-muted sm:gap-2 sm:text-small">
                    <component :is="row.icon" class="size-3.5 shrink-0 text-brand-700 sm:size-4" aria-hidden="true" />
                    <span class="min-w-0 break-words">{{ row.label }}</span>
                  </span>
                  <b class="mt-0.5 block text-caption font-semibold text-ink break-words sm:mt-0 sm:text-small">
                    {{ row.value }}
                  </b>
                </div>
                <p class="flex items-center justify-center gap-1.5 pt-1 text-caption font-medium text-success-ink">
                  <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
                  {{ t('marketing.home.compareAfter') }}
                </p>
              </div>
            </div>
            <span
              class="absolute end-2.5 top-2.5 rounded-full border border-brand-soft bg-brand-soft px-2.5 py-1 text-caption font-semibold text-brand-ink shadow-xs md:end-3 md:top-3"
            >
              {{ t('marketing.home.compareAfter') }}
            </span>
          </div>

          <!-- Divider + knob: the real slider control. -->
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
            class="handle absolute inset-y-0 z-20 w-11 -translate-x-1/2 cursor-ew-resize touch-pan-y focus-visible:outline-none"
            :style="handleStyle"
            @keydown="onKeydown"
          >
            <span class="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-brand-700" aria-hidden="true" />
            <span
              class="knob absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-brand-700 bg-surface text-brand-700 shadow-md"
              aria-hidden="true"
            >
              <ArrowLeftRight class="size-4" />
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/*
 * The divider is the control, so its focus treatment follows the knob rather
 * than the invisible 44px hit area around it.
 */
.handle:focus-visible .knob {
  box-shadow: 0 0 0 4px var(--color-brand-ring), var(--elev-md);
}
</style>
