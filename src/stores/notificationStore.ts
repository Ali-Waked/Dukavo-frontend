import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { ApiError } from '@/lib/axiosClient'
import { registerTenantCacheInvalidator } from '@/lib/tenantContext'
import {
  disconnectEcho,
  getEcho,
  isRealtimeConfigured,
  onRealtimeConnected,
} from '@/lib/echo'
import {
  dismissNotification,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
} from '@/services/notificationService'
import type { Paginated } from '@/types/api'
import type {
  AppNotification,
  NotificationCreatedPayload,
  NotificationReadFilter,
  NotificationScope,
  NotificationSeverity,
  NotificationStatePayload,
} from '@/types/notifications'

/**
 * The bell, the centre and the unread badge, in one store.
 *
 * They share state because they answer the same question: what is waiting for
 * me right now. When Reverb is configured the server pushes a new notification
 * to the user's private channel and the store updates immediately; the timer
 * remains as a slow safety net for a dropped socket, a suspended tab, or an
 * installation that has no Reverb key at all. The list itself is only fetched
 * on demand, so a background poll never churns through rows nobody is looking at.
 */

/** How often the unread count is refreshed while a session is open. */
const POLL_INTERVAL_MS = 60_000

/** How many rows the bell's dropdown shows before "view all". */
export const BELL_PREVIEW_LIMIT = 6

interface LoadFilters {
  category?: string | null
  severity?: NotificationSeverity | null
  scope?: NotificationScope | null
}

export const useNotificationStore = defineStore('notifications', () => {
  const items = ref<AppNotification[]>([])
  const meta = ref<Paginated<AppNotification>['meta'] | null>(null)
  const unreadCount = ref(0)
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** True once this session subscribed to its private channels. */
  const realtime = ref(false)
  /** True while the Reverb socket is connected; reconnects flip it back. */
  const connected = ref(false)

  let timer: ReturnType<typeof setInterval> | null = null

  // Remembered so a push can decide whether the new row belongs in the list
  // the user is currently looking at, without guessing from the UI.
  let lastRequest: { status: NotificationReadFilter } & Required<LoadFilters> = {
    status: 'all',
    category: null,
    severity: null,
    scope: null,
  }

  let realtimeKey: string | null = null
  let personalChannel: string | null = null
  let tenantChannel: string | null = null
  let platformSubscribed = false
  let unbindConnected: (() => void) | null = null

  const hasUnread = computed(() => unreadCount.value > 0)

  function messageFor(caught: unknown, fallback: string): string {
    return caught instanceof ApiError ? caught.message : fallback
  }

  /** Refresh just the badge. A failure keeps the last known count. */
  async function refreshUnreadCount(): Promise<void> {
    try {
      unreadCount.value = (await fetchUnreadCount()).count
    } catch {
      // The badge is auxiliary; a transient failure must not throw into the UI.
    }
  }

  /** Load the centre's list for a filter and page. */
  async function load(
    filter: NotificationReadFilter = 'all',
    page = 1,
    filters: LoadFilters = {},
  ): Promise<void> {
    loading.value = true
    error.value = null

    lastRequest = {
      status: filter,
      category: filters.category ?? null,
      severity: filters.severity ?? null,
      scope: filters.scope ?? null,
    }

    try {
      const result = await fetchNotifications({
        status: filter,
        page,
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.severity ? { severity: filters.severity } : {}),
        ...(filters.scope ? { scope: filters.scope } : {}),
      })
      items.value = result.data
      meta.value = result.meta
    } catch (caught) {
      error.value = messageFor(caught, 'load_failed')
    } finally {
      loading.value = false
    }
  }

  /** Load the newest handful for the bell's dropdown. */
  async function loadPreview(): Promise<void> {
    error.value = null

    lastRequest = { status: 'all', category: null, severity: null, scope: null }

    try {
      const result = await fetchNotifications({ status: 'all', per_page: BELL_PREVIEW_LIMIT })
      items.value = result.data
      meta.value = result.meta
    } catch (caught) {
      error.value = messageFor(caught, 'load_failed')
    }
  }

  function applyReadLocally(notification: AppNotification): void {
    notification.read = true
    notification.read_at = notification.read_at ?? new Date().toISOString()
  }

  function applyUnreadLocally(notification: AppNotification): void {
    notification.read = false
    notification.read_at = null
  }

  /** Whether a newly pushed row belongs in the list currently on screen. */
  function matchesCurrentView(notification: AppNotification): boolean {
    if (lastRequest.status === 'read' && !notification.read) {
      return false
    }

    if (lastRequest.status === 'unread' && notification.read) {
      return false
    }

    if (lastRequest.category && notification.category !== lastRequest.category) {
      return false
    }

    if (lastRequest.severity && notification.severity !== lastRequest.severity) {
      return false
    }

    if (lastRequest.scope && notification.scope !== lastRequest.scope) {
      return false
    }

    return true
  }

  function onCreated(payload: NotificationCreatedPayload): void {
    if (typeof payload.unread_count === 'number') {
      unreadCount.value = payload.unread_count
    }

    const notification = payload.notification

    if (!notification || items.value.some((item) => item.id === notification.id)) {
      return
    }

    if (!matchesCurrentView(notification)) {
      return
    }

    items.value = [notification, ...items.value].slice(0, meta.value?.per_page ?? BELL_PREVIEW_LIMIT)

    if (meta.value) {
      meta.value.total += 1
      meta.value.last_page = Math.max(
        meta.value.current_page,
        Math.ceil(meta.value.total / meta.value.per_page),
      )
    }
  }

  function onState(payload: NotificationStatePayload): void {
    if (typeof payload.unread_count === 'number') {
      unreadCount.value = payload.unread_count
    }

    const ids = new Set(payload.ids)

    switch (payload.action) {
      case 'read_all':
        items.value.forEach((item) => applyReadLocally(item))
        break
      case 'read':
        items.value.forEach((item) => {
          if (ids.has(item.id)) {
            applyReadLocally(item)
          }
        })
        break
      case 'unread':
        items.value.forEach((item) => {
          if (ids.has(item.id)) {
            applyUnreadLocally(item)
          }
        })
        break
      case 'deleted':
        items.value = items.value.filter((item) => !ids.has(item.id))
        if (meta.value) {
          meta.value.total = Math.max(0, meta.value.total - ids.size)
        }
        break
    }
  }

  /**
   * Subscribe to this user's private Reverb channels.
   *
   * Called with the signed-in identity and current workspace. Re-calling with a
   * different tenant leaves the old channels first, so switching workspace never
   * leaves a browser listening to the previous shop.
   */
  function startRealtime(
    userId: number,
    tenantId: number | null = null,
    options: { platform?: boolean } = {},
  ): void {
    if (!isRealtimeConfigured()) {
      return
    }

    const instance = getEcho()

    if (!instance) {
      return
    }

    const key = `${userId}:${tenantId ?? 'none'}:${options.platform ? 'platform' : 'merchant'}`

    if (realtimeKey === key) {
      return
    }

    stopRealtime()

    realtimeKey = key
    personalChannel = `App.Models.User.${userId}`
    instance
      .private(personalChannel)
      .listen('.notification.created', (payload: NotificationCreatedPayload) => onCreated(payload))
      .listen('.notification.state', (payload: NotificationStatePayload) => onState(payload))

    if (tenantId !== null) {
      tenantChannel = `tenant.${tenantId}`
      instance
        .private(tenantChannel)
        .listen('.notification.created', (payload: NotificationCreatedPayload) => onCreated(payload))
        .listen('.notification.state', (payload: NotificationStatePayload) => onState(payload))
    }

    if (options.platform) {
      platformSubscribed = true
      instance
        .private('platform.admins')
        .listen('.notification.created', (payload: NotificationCreatedPayload) => onCreated(payload))
        .listen('.notification.state', (payload: NotificationStatePayload) => onState(payload))
    }

    unbindConnected = onRealtimeConnected(() => {
      connected.value = true
      // A tab that was asleep may have missed events; the authoritative count
      // is one cheap request away and the list refreshes when next opened.
      void refreshUnreadCount()
    })

    connected.value = instance.connectionStatus() === 'connected'
    realtime.value = true
    void refreshUnreadCount()
  }

  function stopRealtime(): void {
    const instance = getEcho()

    if (instance) {
      if (personalChannel) {
        instance.leave(personalChannel)
      }
      if (tenantChannel) {
        instance.leave(tenantChannel)
      }
      if (platformSubscribed) {
        instance.leave('platform.admins')
      }
    }

    unbindConnected?.()
    unbindConnected = null
    realtimeKey = null
    personalChannel = null
    tenantChannel = null
    platformSubscribed = false
    realtime.value = false
    connected.value = false
  }

  async function markRead(id: string): Promise<void> {
    const target = items.value.find((item) => item.id === id)

    if (target?.read) {
      return
    }

    try {
      const updated = await markNotificationRead(id)
      const index = items.value.findIndex((item) => item.id === id)

      if (index !== -1) {
        items.value[index] = updated
      }

      unreadCount.value = Math.max(0, unreadCount.value - 1)
    } catch (caught) {
      error.value = messageFor(caught, 'action_failed')
    }
  }

  async function markUnread(id: string): Promise<void> {
    const target = items.value.find((item) => item.id === id)

    if (!target?.read) {
      return
    }

    try {
      const updated = await markNotificationUnread(id)
      const index = items.value.findIndex((item) => item.id === id)

      if (index !== -1) {
        items.value[index] = updated
      } else {
        applyUnreadLocally(target)
      }

      unreadCount.value += 1
    } catch (caught) {
      error.value = messageFor(caught, 'action_failed')
    }
  }

  async function markAllRead(): Promise<void> {
    if (unreadCount.value === 0) {
      return
    }

    try {
      await markAllNotificationsRead()
      items.value.forEach((item) => applyReadLocally(item))
      unreadCount.value = 0
    } catch (caught) {
      error.value = messageFor(caught, 'action_failed')
    }
  }

  async function dismiss(id: string): Promise<void> {
    const target = items.value.find((item) => item.id === id)
    const wasUnread = target ? !target.read : false

    try {
      await dismissNotification(id)
      items.value = items.value.filter((item) => item.id !== id)

      if (wasUnread) {
        unreadCount.value = Math.max(0, unreadCount.value - 1)
      }

      if (meta.value) {
        meta.value.total = Math.max(0, meta.value.total - 1)
      }
    } catch (caught) {
      error.value = messageFor(caught, 'action_failed')
    }
  }

  /** Begin refreshing the badge. Idempotent, so several mounts share one timer. */
  function startPolling(): void {
    if (timer !== null) {
      return
    }

    void refreshUnreadCount()
    timer = setInterval(() => void refreshUnreadCount(), POLL_INTERVAL_MS)
  }

  function stopPolling(): void {
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  /** Reset on sign-out so the next session starts from a clean badge. */
  function reset(): void {
    stopRealtime()
    disconnectEcho()
    stopPolling()
    items.value = []
    meta.value = null
    unreadCount.value = 0
    loading.value = false
    error.value = null
  }

  /**
   * A workspace change must not leave the previous tenant's notifications — or
   * its unread badge — on screen. `startRealtime` resubscribes to the new
   * channels through the existing identity watcher in `NotificationBell`.
   */
  function clearTenantData(): void {
    stopRealtime()
    stopPolling()
    items.value = []
    meta.value = null
    unreadCount.value = 0
    loading.value = false
    error.value = null
    lastRequest = { status: 'all', category: null, severity: null, scope: null }
  }

  registerTenantCacheInvalidator(clearTenantData)

  return {
    items,
    meta,
    unreadCount,
    loading,
    error,
    realtime,
    connected,
    hasUnread,
    refreshUnreadCount,
    load,
    loadPreview,
    markRead,
    markUnread,
    markAllRead,
    dismiss,
    startRealtime,
    stopRealtime,
    startPolling,
    stopPolling,
    reset,
    clearTenantData,
  }
})
