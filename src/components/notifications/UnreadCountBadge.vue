<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '@/i18n'
import { useNotificationStore } from '@/stores/notificationStore'

/**
 * The small unread count badge.
 *
 * It reads the store by default so the bell, the sidebar and the mobile tab bar
 * cannot disagree about the number, but accepts an explicit `count` for previews
 * and tests. Once the count passes `max` it shows `max+` rather than growing the
 * pill until it breaks the icon.
 */

const props = withDefaults(
  defineProps<{
    count?: number
    max?: number
    /** Render a dot instead of a number (useful where space is tight). */
    dot?: boolean
  }>(),
  { max: 9 },
)

const notifications = useNotificationStore()
const { t } = useI18n()

const value = computed(() => props.count ?? notifications.unreadCount)
const visible = computed(() => value.value > 0)
const label = computed(() => (value.value > props.max ? `${props.max}+` : String(value.value)))
</script>

<template>
  <span
    v-if="visible"
    class="pointer-events-none absolute -end-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-accent-500 px-1 text-[10px] font-semibold leading-4 text-white"
    :aria-label="t('notifications.center.unreadCount', { count: value })"
  >
    <span v-if="dot" class="size-2 rounded-full bg-white" aria-hidden="true" />
    <template v-else>{{ label }}</template>
  </span>
</template>
