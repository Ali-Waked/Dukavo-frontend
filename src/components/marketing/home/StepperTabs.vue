<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n, type MessageKey } from '@/i18n'
import { useLocale } from '@/composables/useLocale'

/**
 * The horizontal step rail.
 *
 * Below `lg` it is a snap-scrolling rail with a hidden scrollbar: five
 * 44px-tall tabs never fit on a phone, so the rail scrolls instead of
 * squeezing the labels. From `lg` up it becomes an evenly spaced five-column
 * grid. The active tab is always filled and always scrolled into view, and
 * arrow keys follow the reading direction.
 */
const props = defineProps<{
  steps: ReadonlyArray<{ id: string; titleKey: MessageKey }>
  current: number
  panelId: string
  idPrefix: string
  label: string
  reduced: boolean
}>()

const emit = defineEmits<{
  select: [index: number]
}>()

const { t } = useI18n()
const { dir } = useLocale()

const railEl = ref<HTMLElement | null>(null)

async function scrollActiveIntoView(): Promise<void> {
  await nextTick()
  const rail = railEl.value

  // On desktop the grid has no overflow; scrolling there would move the page.
  if (!rail || rail.scrollWidth <= rail.clientWidth + 1) {
    return
  }

  const active = rail.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  if (!active) {
    return
  }

  /*
   * Scroll only the rail, never the page. The rect delta is a physical
   * distance, and `scrollBy` applies it to the same physical axis in both
   * directions, so the active tab still centres in RTL without mirrored maths.
   */
  const railRect = rail.getBoundingClientRect()
  const activeRect = active.getBoundingClientRect()
  const delta = activeRect.left + activeRect.width / 2 - (railRect.left + railRect.width / 2)

  rail.scrollBy({ left: delta, behavior: props.reduced ? 'auto' : 'smooth' })
}

watch(() => props.current, () => void scrollActiveIntoView())

function onRailKeydown(event: KeyboardEvent): void {
  const forward = dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const backward = dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  let target = -1

  if (event.key === forward) target = Math.min(props.current + 1, props.steps.length - 1)
  else if (event.key === backward) target = Math.max(props.current - 1, 0)
  else if (event.key === 'Home') target = 0
  else if (event.key === 'End') target = props.steps.length - 1
  else return

  event.preventDefault()
  emit('select', target)
  nextTick(() => railEl.value?.querySelector<HTMLElement>(`[data-index="${target}"]`)?.focus())
}
</script>

<template>
  <div
    ref="railEl"
    role="tablist"
    :aria-label="label"
    class="stepper-tabs flex snap-x snap-mandatory gap-1.5 overflow-x-auto border-b border-line bg-canvas p-2 sm:gap-2 sm:p-3 lg:grid lg:grid-cols-5 lg:overflow-visible lg:snap-none"
    @keydown="onRailKeydown"
  >
    <button
      v-for="(item, index) in steps"
      :id="`${idPrefix}-tab-${index}`"
      :key="item.id"
      type="button"
      role="tab"
      :data-index="index"
      :aria-controls="panelId"
      :aria-selected="current === index"
      :tabindex="current === index ? 0 : -1"
      class="flex min-h-11 min-w-11 shrink-0 snap-start items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-center font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:w-full lg:min-w-0"
      :class="
        current === index
          ? 'bg-brand-700 text-white shadow-sm'
          : 'bg-surface text-muted ring-1 ring-line hover:bg-surface-2 hover:text-ink'
      "
      @click="emit('select', index)"
    >
      <span
        class="metric grid size-6 shrink-0 place-items-center rounded-full text-[0.75rem] font-semibold"
        :class="
          current === index
            ? 'bg-white text-brand-700'
            : 'bg-surface-2 text-muted ring-1 ring-line'
        "
      >
        {{ index + 1 }}
      </span>
      <span
        class="whitespace-nowrap text-[clamp(0.875rem,0.84rem+0.16vw,1rem)] leading-tight lg:whitespace-nowrap"
      >
        {{ t(item.titleKey) }}
      </span>
    </button>
  </div>
</template>

<style scoped>
/* The rail must not grow a permanent scrollbar gutter on touch devices. */
.stepper-tabs {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.stepper-tabs::-webkit-scrollbar {
  display: none;
}
</style>
