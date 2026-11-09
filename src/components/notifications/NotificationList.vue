<script setup lang="ts">
import { Inbox } from '@/components/icons'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import NotificationItem from '@/components/notifications/NotificationItem.vue'
import { useI18n } from '@/i18n'
import type { AppNotification } from '@/types/notifications'

/**
 * A list of notification rows, with its own loading and empty states.
 *
 * Shared by the bell dropdown and the full centre so both render a row the same
 * way. Actions live in {@link NotificationItem} and reach the store directly;
 * this component only decides what to show when there is nothing to show.
 */

withDefaults(
  defineProps<{
    items: AppNotification[]
    loading?: boolean
    /** Used by the bell's narrow dropdown to keep rows dense. */
    compact?: boolean
  }>(),
  { loading: false, compact: false },
)

const { t } = useI18n()
</script>

<template>
  <div v-if="loading && items.length === 0" class="divide-y divide-line" aria-busy="true">
    <div v-for="index in compact ? 3 : 5" :key="index" class="flex animate-pulse gap-3 px-4 py-4">
      <span class="size-9 shrink-0 rounded-lg bg-surface-2" />
      <span class="flex-1 space-y-2">
        <span class="block h-3.5 w-1/3 rounded bg-surface-2" />
        <span class="block h-3 w-2/3 rounded bg-surface-2" />
      </span>
    </div>
  </div>

  <div v-else-if="items.length > 0" class="divide-y divide-line">
    <NotificationItem v-for="notification in items" :key="notification.id" :notification="notification" />
  </div>

  <BaseEmptyState
    v-else
    :icon="Inbox"
    :title="t('notifications.center.empty')"
    :description="t('notifications.center.emptyBody')"
    :compact="compact"
  />
</template>
