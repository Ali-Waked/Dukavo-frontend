<script setup lang="ts">
import { computed } from 'vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import { useI18n } from '@/i18n'

const props = defineProps<{
  state?: string | null
  notice?: string | null
  readOnly?: boolean
}>()

const { t } = useI18n()

const message = computed(() => {
  if (props.notice) return props.notice
  if (props.readOnly) return t('platform.analytics.notices.readOnly')
  if (props.state === 'paused') return t('platform.analytics.notices.paused')
  if (props.state === 'disabled') return t('platform.analytics.notices.disabled')
  return null
})
</script>

<template>
  <BaseAlert v-if="message" tone="info">
    {{ message }}
  </BaseAlert>
</template>
