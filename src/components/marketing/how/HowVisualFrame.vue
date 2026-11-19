<script setup lang="ts">
import { computed } from 'vue'
import { Info } from '@/components/icons'
import { useInView } from '@/composables/useInView'

/**
 * The frame shared by the six journey illustrations.
 *
 * It owns the card chrome, the reveal trigger and the caption, while each
 * visual supplies its own composition through the default slot. The slot also
 * receives `visible`, so a visual can stagger its own rows and draw its own
 * connectors at the moment the frame enters the viewport.
 *
 * The frame is exposed to assistive technology as a single labelled image:
 * the text inside is sample data, and reading a fictional order line aloud
 * would be noise next to the real step copy.
 */
const props = withDefaults(
  defineProps<{
    label: string
    note?: string
  }>(),
  { note: undefined },
)

const { el, inView } = useInView<HTMLDivElement>({ threshold: 0.16 })

const accessibleLabel = computed(() =>
  props.note ? `${props.label}. ${props.note}` : props.label,
)
</script>

<template>
  <div
    ref="el"
    role="img"
    :aria-label="accessibleLabel"
    class="how-frame relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5"
    :class="{ 'how-frame-visible': inView }"
  >
    <div class="pointer-events-none absolute inset-0" aria-hidden="true">
      <div class="absolute -end-16 -top-20 size-48 rounded-full bg-brand-soft opacity-70 blur-2xl" />
      <div class="absolute -bottom-24 -start-10 size-40 rounded-full bg-accent-400/5 blur-2xl" />
    </div>

    <div class="relative flex flex-wrap items-center justify-between gap-2">
      <span class="inline-flex items-center gap-2 text-caption font-semibold tracking-[0.12em] text-muted uppercase">
        <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
        {{ label }}
      </span>
      <slot name="badge" />
    </div>

    <div class="relative mt-4 min-w-0">
      <slot :visible="inView" />
    </div>

    <p v-if="note" class="relative mt-4 flex items-start gap-1.5 text-caption text-muted">
      <Info class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ note }}</span>
    </p>
  </div>
</template>
