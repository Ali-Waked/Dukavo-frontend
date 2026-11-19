<script setup lang="ts">
import { computed } from 'vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import { useI18n } from '@/i18n'
import { connectTone, localized } from '@/utils/connect'

/**
 * One badge for every connection state.
 *
 * The label is the server's `state_label` / `state_label_ar`, so "credentials
 * saved" can never be shown as "connected": the state is already derived from
 * the lifecycle and the last real provider check.
 */
const props = withDefaults(
  defineProps<{
    label: string
    labelAr?: string | null
    tone?: string | null
    dot?: boolean
    size?: 'sm' | 'md'
  }>(),
  { labelAr: null, tone: null, dot: false, size: 'md' },
)

const { locale } = useI18n()

const text = computed(() => localized(props.label, props.labelAr, locale.value === 'ar'))
</script>

<template>
  <BaseBadge :tone="connectTone(tone)" :dot="dot" :size="size">{{ text }}</BaseBadge>
</template>
