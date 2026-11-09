import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  NotificationCampaign,
  NotificationCampaignAudience,
  NotificationCampaignPayload,
  NotificationCampaignPreview,
  NotificationCampaignStats,
} from '@/types/notificationCampaign'

/**
 * Platform announcement administration.
 *
 * Only platform operators with the matching permission can call these routes;
 * a merchant token never has a path here. The service is separate from the
 * personal notification service on purpose: these calls manage Dukavo's own
 * broadcasts, not the signed-in user's inbox.
 */

const BASE = '/platform/notification-campaigns'

export function fetchNotificationCampaigns(params: {
  status?: string
  search?: string
  page?: number
  per_page?: number
} = {}): Promise<Paginated<NotificationCampaign>> {
  return api.list<NotificationCampaign>(BASE, { ...params })
}

export function fetchNotificationCampaign(id: number): Promise<NotificationCampaign> {
  return api.get<NotificationCampaign>(`${BASE}/${id}`)
}

export function createNotificationCampaign(
  payload: NotificationCampaignPayload,
): Promise<NotificationCampaign> {
  return api.post<NotificationCampaign>(BASE, payload)
}

export function updateNotificationCampaign(
  id: number,
  payload: Partial<NotificationCampaignPayload>,
): Promise<NotificationCampaign> {
  return api.patch<NotificationCampaign>(`${BASE}/${id}`, payload)
}

export function deleteNotificationCampaign(id: number): Promise<void> {
  return api.delete(`${BASE}/${id}`)
}

export function scheduleNotificationCampaign(
  id: number,
  scheduledAt: string,
): Promise<NotificationCampaign> {
  return api.post<NotificationCampaign>(`${BASE}/${id}/schedule`, { scheduled_at: scheduledAt })
}

export function publishNotificationCampaign(id: number): Promise<NotificationCampaign> {
  return api.post<NotificationCampaign>(`${BASE}/${id}/publish`)
}

export function cancelNotificationCampaign(id: number): Promise<NotificationCampaign> {
  return api.post<NotificationCampaign>(`${BASE}/${id}/cancel`)
}

export function previewNotificationCampaign(payload: {
  title: string
  body: string
  user_id?: number | null
}): Promise<NotificationCampaignPreview> {
  return api.post<NotificationCampaignPreview>(`${BASE}/preview`, payload)
}

export function countNotificationCampaignAudience(
  audience: NotificationCampaignAudience,
): Promise<{ count: number }> {
  return api.post<{ count: number }>(`${BASE}/audience-count`, { audience })
}

export function fetchNotificationCampaignStats(id: number): Promise<NotificationCampaignStats> {
  return api.get<NotificationCampaignStats>(`${BASE}/${id}/stats`)
}
