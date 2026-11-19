<script setup lang="ts">
import { computed } from 'vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import { useI18n } from '@/i18n'
import type { AnalyticsRange } from '@/types/platformAnalytics'

/** One date-range control for every report page. */
const props = withDefaults(
  defineProps<{
    range: AnalyticsRange
    from?: string
    to?: string
    loading?: boolean
  }>(),
  { from: '', to: '', loading: false },
)

const emit = defineEmits<{
  'update:range': [value: AnalyticsRange]
  'update:from': [value: string]
  'update:to': [value: string]
}>()

const { t } = useI18n()

const options = computed(() => [
  { value: 'today', label: t('platform.analytics.shared.rangeToday') },
  { value: '7d', label: t('platform.analytics.shared.range7d') },
  { value: '30d', label: t('platform.analytics.shared.range30d') },
  { value: '90d', label: t('platform.analytics.shared.range90d') },
  { value: 'custom', label: t('platform.analytics.shared.rangeCustom') },
])

function onRange(value: string): void {
  emit('update:range', value as AnalyticsRange)
}
</script>

<template>
  <div class="flex flex-wrap items-end gap-3">
    <BaseSelect
      :model-value="props.range"
      :label="t('platform.analytics.shared.range')"
      :options="options"
      :loading="props.loading"
      class="w-40"
      @update:model-value="onRange"
    />

    <template v-if="props.range === 'custom'">
      <label class="space-y-1.5">
        <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.shared.from') }}</span>
        <input
          type="date"
          :value="props.from"
          :max="props.to || undefined"
          class="input-control h-9"
          @input="emit('update:from', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <label class="space-y-1.5">
        <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.shared.to') }}</span>
        <input
          type="date"
          :value="props.to"
          :min="props.from || undefined"
          class="input-control h-9"
          @input="emit('update:to', ($event.target as HTMLInputElement).value)"
        />
      </label>
    </template>
  </div>
</template>
