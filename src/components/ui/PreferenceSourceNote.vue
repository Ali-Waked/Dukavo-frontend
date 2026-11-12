<script setup lang="ts">
import { computed } from 'vue'
import { useI18n, type MessageKey } from '@/i18n'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import type { PreferenceSource } from '@/types/profile'

/**
 * Where a detected preference came from.
 *
 * An IP-derived country or city is an estimate, never a verified address, so
 * the wording and tone say so. Only a value the person saved themselves is
 * presented as confirmed.
 */
const props = withDefaults(
  defineProps<{
    source: PreferenceSource
    confidence?: number
  }>(),
  { confidence: undefined },
)

const { t } = useI18n()

const LABELS: Record<PreferenceSource, MessageKey> = {
  ip: 'profile.source.ip',
  device: 'profile.source.device',
  browser: 'profile.source.browser',
  manual: 'profile.source.manual',
  default: 'profile.source.default',
  existing: 'profile.source.existing',
}

const TONES: Record<PreferenceSource, BadgeTone> = {
  ip: 'warning',
  device: 'info',
  browser: 'info',
  manual: 'success',
  default: 'neutral',
  existing: 'success',
}

const approximate = computed(() => props.source === 'ip' || props.source === 'default')
</script>

<template>
  <span class="inline-flex flex-wrap items-center gap-2">
    <BaseBadge :tone="TONES[source]" size="sm" dot>
      {{ t(LABELS[source]) }}
    </BaseBadge>

    <span v-if="confidence !== undefined && confidence > 0" class="text-caption text-subtle">
      {{ t('profile.source.confidence', { value: confidence }) }}
    </span>

    <span v-if="approximate" class="text-caption text-warning-ink">
      {{ t('profile.source.approximate') }}
    </span>
  </span>
</template>
