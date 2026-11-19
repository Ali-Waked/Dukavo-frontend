<script setup lang="ts">
import AnalyticsRangeFilter from '@/components/analytics/AnalyticsRangeFilter.vue'
import AnalyticsStateNotice from '@/components/analytics/AnalyticsStateNotice.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { RefreshCw, Download } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { AnalyticsRange } from '@/types/platformAnalytics'

/** Shared chrome for every read-only analytics report. */
withDefaults(
  defineProps<{
    title: string
    description: string
    loading?: boolean
    error?: string | null
    state?: string | null
    readOnly?: boolean
    range: AnalyticsRange
    from?: string
    to?: string
    showExport?: boolean
  }>(),
  { loading: false, error: null, state: null, readOnly: false, from: '', to: '', showExport: true },
)

const emit = defineEmits<{
  'update:range': [value: AnalyticsRange]
  'update:from': [value: string]
  'update:to': [value: string]
  refresh: []
  export: []
}>()

const { t } = useI18n()
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="title" :description="description">
      <template #actions>
        <AnalyticsRangeFilter
          :range="range"
          :from="from"
          :to="to"
          :loading="loading"
          @update:range="emit('update:range', $event)"
          @update:from="emit('update:from', $event)"
          @update:to="emit('update:to', $event)"
        />
        <BaseButton variant="secondary" size="sm" :icon="RefreshCw" :loading="loading" @click="emit('refresh')">
          {{ t('platform.analytics.shared.refresh') }}
        </BaseButton>
        <BaseButton
          v-if="showExport"
          variant="secondary"
          size="sm"
          :icon="Download"
          :disabled="loading"
          @click="emit('export')"
        >
          {{ t('platform.analytics.shared.exportCsv') }}
        </BaseButton>
      </template>
    </PageHeader>

    <AnalyticsStateNotice :state="state" :read-only="readOnly" />

    <BaseAlert v-if="error" tone="danger" :title="t('platform.analytics.shared.error')">
      {{ error }}
    </BaseAlert>

    <slot />
  </div>
</template>
