<script setup lang="ts">
import { computed } from 'vue'
import { CircleDashed } from '@/components/icons'
import { useI18n } from '@/i18n'
import { statusEntry, type StatusGroup } from '@/constants/statusRegistry'
import { BADGE_DOT_CLASSES, BADGE_TONE_CLASSES } from './badgeTones'

/**
 * Renders any backend status from the status registry: translated label,
 * icon and tone, so colour is never the only signal.
 *
 * Variants: `badge` (soft pill with icon, the default), `dot` (dot + label,
 * for dense tables and legends) and `icon` (icon-only pill; the label stays
 * available as its accessible name and tooltip).
 *
 * A value the registry does not know yet still renders, neutrally, with the
 * optional server-provided `fallbackLabel` or the humanised value. That keeps
 * a new backend case visible instead of blank until the registry learns it.
 */
const props = withDefaults(
  defineProps<{
    group: StatusGroup
    value: string | null | undefined
    variant?: 'badge' | 'dot' | 'icon'
    size?: 'sm' | 'md'
    fallbackLabel?: string | null
  }>(),
  { variant: 'badge', size: 'md', fallbackLabel: null },
)

const { t } = useI18n()

const entry = computed(() => statusEntry(props.group, props.value))
const tone = computed(() => entry.value?.tone ?? 'neutral')
const icon = computed(() => entry.value?.icon ?? CircleDashed)
const label = computed(() => {
  if (entry.value) return t(entry.value.key)
  if (props.fallbackLabel) return props.fallbackLabel
  const raw = props.value ?? ''
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1).replaceAll('_', ' ') : '—'
})
</script>

<template>
  <span
    v-if="variant === 'dot'"
    class="inline-flex items-center gap-1.5 text-ink"
    :class="size === 'sm' ? 'text-caption' : 'text-small'"
  >
    <span class="size-2 shrink-0 rounded-full" :class="BADGE_DOT_CLASSES[tone]" aria-hidden="true" />
    {{ label }}
  </span>
  <span
    v-else-if="variant === 'icon'"
    class="inline-grid size-7 place-items-center rounded-full border"
    :class="BADGE_TONE_CLASSES[tone]"
    role="img"
    :aria-label="label"
    :title="label"
  >
    <component :is="icon" class="size-3.5" aria-hidden="true" />
  </span>
  <span
    v-else
    class="inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap"
    :class="[BADGE_TONE_CLASSES[tone], size === 'sm' ? 'px-2 py-0.5 text-caption' : 'px-2.5 py-1 text-small']"
  >
    <component :is="icon" class="shrink-0" :class="size === 'sm' ? 'size-3' : 'size-3.5'" aria-hidden="true" />
    {{ label }}
  </span>
</template>
