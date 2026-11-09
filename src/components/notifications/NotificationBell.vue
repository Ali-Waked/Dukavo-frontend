<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Bell } from '@/components/icons'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import NotificationDropdown from '@/components/notifications/NotificationDropdown.vue'
import UnreadCountBadge from '@/components/notifications/UnreadCountBadge.vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationStore } from '@/stores/notificationStore'

/**
 * The bell in the topbar.
 *
 * It owns the real-time lifecycle for the whole signed-in shell: it subscribes
 * to this user's private channel and re-subscribes when the active workspace or
 * platform mode changes. A one-minute count poll remains as a safety net, so a
 * dropped socket or a Reverb-less deployment still shows an honest badge. The
 * dropdown only fetches when opened.
 */

const { t } = useI18n()
const auth = useAuthStore()
const notifications = useNotificationStore()
const dropdown = ref<InstanceType<typeof BaseDropdown> | null>(null)

function syncRealtime(): void {
  const userId = auth.user?.id

  if (!userId) {
    notifications.stopRealtime()
    return
  }

  notifications.startRealtime(userId, auth.activeTenant?.id ?? null, {
    platform: auth.isPlatformMode,
  })
}

onMounted(() => {
  notifications.startPolling()
  syncRealtime()
})

watch(
  () => [auth.user?.id, auth.activeTenant?.id, auth.isPlatformMode],
  () => syncRealtime(),
)

onBeforeUnmount(() => {
  notifications.stopPolling()
  notifications.stopRealtime()
})

function close(): void {
  dropdown.value?.close()
}
</script>

<template>
  <BaseDropdown ref="dropdown" align="end">
    <template #trigger>
      <button
        type="button"
        class="relative btn-icon"
        :title="t('notifications.center.title')"
        :aria-label="t('notifications.center.title')"
      >
        <Bell class="size-5" />
        <UnreadCountBadge />
      </button>
    </template>

    <NotificationDropdown @navigate="close" />
  </BaseDropdown>
</template>
