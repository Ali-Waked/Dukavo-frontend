<script setup lang="ts">
import { computed } from 'vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import { useI18n } from '@/i18n'
import type {
  NotificationReadFilter,
  NotificationScope,
  NotificationSeverity,
} from '@/types/notifications'

/**
 * The centre's filter bar.
 *
 * Status, category, severity and scope are the only dimensions the API accepts,
 * so the component exposes exactly those. Keeping the options here means the
 * page stays about layout and the filter set has one definition.
 */

export interface NotificationFilterState {
  status: NotificationReadFilter
  category: string
  severity: 'all' | NotificationSeverity
  scope: 'all' | NotificationScope
}

const props = defineProps<{
  modelValue: NotificationFilterState
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: NotificationFilterState]
}>()

const { t, tDynamic } = useI18n()

const CATEGORIES = [
  'orders',
  'inventory',
  'messages',
  'automation',
  'reports',
  'announcements',
  'approvals',
  'team',
  'security',
  'tenants',
  'leads',
] as const

const statusOptions = computed(() => [
  { value: 'all', label: t('notifications.center.filter.all') },
  { value: 'unread', label: t('notifications.center.filter.unread') },
  { value: 'read', label: t('notifications.center.filter.read') },
])

const categoryOptions = computed(() => [
  { value: 'all', label: t('notifications.center.category.all') },
  ...CATEGORIES.map((category) => ({
    value: category,
    label: tDynamic('notifications.center.category', category),
  })),
])

const severityOptions = computed(() => [
  { value: 'all', label: t('notifications.center.severity.all') },
  { value: 'info', label: t('notifications.center.severity.info') },
  { value: 'success', label: t('notifications.center.severity.success') },
  { value: 'warning', label: t('notifications.center.severity.warning') },
  { value: 'critical', label: t('notifications.center.severity.critical') },
])

const scopeOptions = computed(() => [
  { value: 'all', label: t('notifications.center.scope.all') },
  { value: 'tenant', label: t('notifications.center.scope.tenant') },
  { value: 'platform', label: t('notifications.center.scope.platform') },
])

function update<K extends keyof NotificationFilterState>(
  key: K,
  value: NotificationFilterState[K],
): void {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}
</script>

<template>
  <div class="flex flex-wrap items-end gap-3">
    <BaseSelect
      class="w-44"
      :model-value="modelValue.status"
      :label="t('notifications.center.statusLabel')"
      :options="statusOptions"
      :disabled="disabled"
      @update:model-value="update('status', $event as NotificationReadFilter)"
    />

    <BaseSelect
      class="w-44"
      :model-value="modelValue.category"
      :label="t('notifications.center.categoryLabel')"
      :options="categoryOptions"
      :disabled="disabled"
      @update:model-value="update('category', $event)"
    />

    <BaseSelect
      class="w-44"
      :model-value="modelValue.severity"
      :label="t('notifications.center.severityLabel')"
      :options="severityOptions"
      :disabled="disabled"
      @update:model-value="update('severity', $event as NotificationFilterState['severity'])"
    />

    <BaseSelect
      class="w-44"
      :model-value="modelValue.scope"
      :label="t('notifications.center.scopeLabel')"
      :options="scopeOptions"
      :disabled="disabled"
      @update:model-value="update('scope', $event as NotificationFilterState['scope'])"
    />
  </div>
</template>
