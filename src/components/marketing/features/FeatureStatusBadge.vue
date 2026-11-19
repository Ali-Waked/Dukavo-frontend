<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, CircleMinus, Clock, Settings, type LucideIcon } from '@/components/icons'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import { useI18n } from '@/i18n'
import type { BadgeTone } from '@/components/ui/badgeTones'
import type { MarketingFeature } from '@/types/marketing'

/**
 * The single source of truth for capability availability on the public site.
 *
 * `requires_configuration` is not a fourth availability value — it is a real
 * merchant prerequisite on an otherwise released capability. Keeping that
 * distinction here means every card, row and legend renders the same four
 * statuses, and a "requires setup" feature can never borrow the visual
 * language of a plain "available" one.
 */
const props = withDefaults(
  defineProps<{
    feature: MarketingFeature
    size?: 'sm' | 'md'
  }>(),
  { size: 'sm' },
)

const { t } = useI18n()

type StatusKind = 'available' | 'setup' | 'partial' | 'coming'

const kind = computed<StatusKind>(() => {
  if (props.feature.availability === 'coming_soon') return 'coming'
  if (props.feature.availability === 'partial') return 'partial'
  return props.feature.requires_configuration ? 'setup' : 'available'
})

const label = computed(() => {
  switch (kind.value) {
    case 'partial':
      return t('marketing.features.partial')
    case 'coming':
      return t('marketing.features.comingSoon')
    case 'setup':
      return t('marketing.features.needsSetup')
    default:
      return t('marketing.features.available')
  }
})

const tone = computed<BadgeTone>(() => {
  switch (kind.value) {
    case 'partial':
      return 'warning'
    case 'coming':
      return 'info'
    case 'setup':
      return 'brand'
    default:
      return 'success'
  }
})

const icon = computed<LucideIcon>(() => {
  switch (kind.value) {
    case 'partial':
      return CircleMinus
    case 'coming':
      return Clock
    case 'setup':
      return Settings
    default:
      return CheckCircle2
  }
})

defineExpose({ kind })
</script>

<template>
  <BaseBadge :tone="tone" :size="size" class="whitespace-nowrap">
    <component :is="icon" class="size-3 shrink-0" aria-hidden="true" />
    {{ label }}
  </BaseBadge>
</template>
