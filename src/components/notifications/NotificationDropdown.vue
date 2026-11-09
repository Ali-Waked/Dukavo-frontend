<script setup lang="ts">
import { onMounted } from 'vue'
import NotificationList from '@/components/notifications/NotificationList.vue'
import { useI18n } from '@/i18n'
import { useNotificationStore } from '@/stores/notificationStore'

/**
 * The bell's dropdown panel.
 *
 * Mounted only while the dropdown is open, so it fetches the preview on open
 * rather than keeping a list in memory for a bell nobody clicked. "Mark all
 * read" and row actions go through the store, which also tells the user's other
 * tabs over Reverb.
 */

const emit = defineEmits<{ navigate: [] }>()

const { t } = useI18n()
const notifications = useNotificationStore()

onMounted(() => {
  void notifications.loadPreview()
})
</script>

<template>
  <div class="w-80 max-w-[calc(100vw-2rem)]">
    <div class="flex items-center justify-between border-b border-line px-4 py-2.5">
      <span class="text-sm font-semibold text-ink">{{ t('notifications.center.title') }}</span>
      <button
        v-if="notifications.hasUnread"
        type="button"
        class="text-caption font-medium text-brand-ink transition hover:underline"
        @click="notifications.markAllRead()"
      >
        {{ t('notifications.center.markAllRead') }}
      </button>
    </div>

    <div class="max-h-96 overflow-y-auto">
      <NotificationList :items="notifications.items" :loading="notifications.loading" compact />
    </div>

    <div class="border-t border-line p-2">
      <RouterLink
        :to="{ name: 'notifications.index' }"
        class="block w-full rounded-md px-3 py-2 text-center text-sm font-medium text-brand-ink transition hover:bg-surface-2"
        @click="emit('navigate')"
      >
        {{ t('notifications.center.viewAll') }}
      </RouterLink>
    </div>
  </div>
</template>
