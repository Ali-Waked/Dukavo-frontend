<script setup lang="ts">
import { computed } from 'vue'
import { Mail, Send } from '@/components/icons'
import type { ChannelId } from './channels'

/**
 * A channel mark, recognisable without importing brand logos.
 *
 * Lucide no longer ships WhatsApp/Instagram/Messenger glyphs, so the three
 * conversation channels use small hand-drawn marks and the two utility channels
 * use their Lucide counterpart. The tones come from the semantic token set, so
 * the marks stay inside the palette instead of introducing saturated brand
 * colours the rest of the site does not use.
 */
const props = withDefaults(
  defineProps<{
    channel: ChannelId
    size?: 'sm' | 'md'
  }>(),
  { size: 'md' },
)

const TONES: Record<ChannelId, string> = {
  whatsapp: 'bg-success-soft text-success-ink',
  instagram: 'bg-danger-soft text-danger-ink',
  messenger: 'bg-info-soft text-info-ink',
  telegram: 'bg-info-soft text-info-ink',
  email: 'bg-surface-2 text-muted',
}

const tone = computed(() => TONES[props.channel])
const box = computed(() =>
  props.size === 'sm' ? 'size-7 rounded-md' : 'size-9 rounded-lg',
)
const glyph = computed(() => (props.size === 'sm' ? 'size-3.5' : 'size-4'))
</script>

<template>
  <span
    class="grid shrink-0 place-items-center ring-1 ring-line/70 ring-inset"
    :class="[box, tone]"
  >
    <Mail v-if="channel === 'email'" :class="glyph" aria-hidden="true" />
    <Send v-else-if="channel === 'telegram'" :class="glyph" aria-hidden="true" />
    <svg
      v-else-if="channel === 'instagram'"
      :class="glyph"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" stroke="currentColor" stroke-width="2" />
      <circle cx="12" cy="12" r="3.75" stroke="currentColor" stroke-width="2" />
      <circle cx="17.4" cy="6.6" r="1.15" fill="currentColor" />
    </svg>
    <svg
      v-else-if="channel === 'messenger'"
      :class="glyph"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 2.8c-5.1 0-9.2 3.7-9.2 8.4 0 2.6 1.2 4.9 3.2 6.4V22l3-1.6c.9.2 1.9.4 3 .4 5.1 0 9.2-3.7 9.2-8.4S17.1 2.8 12 2.8Z"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <path
        d="m7.1 13.6 3.3-3.9 3.1 2.3 3.4-2.9"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
    <svg
      v-else
      :class="glyph"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 2.8a9.2 9.2 0 0 0-7.9 13.9L2.8 21.2l4.6-1.3A9.2 9.2 0 1 0 12 2.8Z"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <path
        d="M9.1 7.6c.4-.5 1.1-.4 1.4.1l.7 1.3c.2.4.1.8-.2 1.1l-.5.4c.5 1 1.3 1.8 2.3 2.3l.4-.5c.3-.3.7-.4 1.1-.2l1.3.7c.5.3.6 1 .1 1.4-.9.7-2 .8-3 .3-1.5-.9-2.8-2.1-3.8-3.6-.5-1-.4-2.1.2-3.3Z"
        fill="currentColor"
      />
    </svg>
  </span>
</template>
