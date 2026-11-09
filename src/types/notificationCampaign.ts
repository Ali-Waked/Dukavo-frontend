import type { NotificationPriority, NotificationSeverity } from '@/types/notifications'

/**
 * Platform announcement wire types.
 *
 * A campaign is Dukavo's own communication, addressed to merchants across
 * workspaces. It has no tenant, and only platform operators holding
 * `notifications.view` / `notifications.manage` can reach these endpoints.
 */

export type NotificationCampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'completed'
  | 'cancelled'
  | 'failed'

export type NotificationCampaignChannel = 'in_app' | 'push' | 'mail'

export interface NotificationCampaignAudience {
  type: 'all' | 'tenants' | 'users'
  tenant_ids?: number[]
  user_ids?: number[]
  exclude_user_ids?: number[]
}

export interface NotificationCampaignCounts {
  total: number
  queued: number
  sent: number
  failed: number
  skipped: number
}

export interface NotificationCampaign {
  id: number
  uuid: string
  title: string
  body: string
  category: string
  severity: NotificationSeverity
  priority: NotificationPriority
  action_url: string | null
  channels: NotificationCampaignChannel[]
  audience: NotificationCampaignAudience
  is_marketing: boolean
  status: NotificationCampaignStatus
  status_label: string
  scheduled_at: string | null
  published_at: string | null
  cancelled_at: string | null
  completed_at: string | null
  counts: NotificationCampaignCounts
  creator: { id: number; name: string } | null
  can_edit: boolean
  can_publish: boolean
  can_cancel: boolean
  created_at: string | null
  updated_at: string | null
}

export interface NotificationCampaignPayload {
  title: string
  body: string
  category?: string
  severity?: NotificationSeverity
  priority?: NotificationPriority
  action_url?: string | null
  channels: NotificationCampaignChannel[]
  audience: NotificationCampaignAudience
  is_marketing?: boolean
  scheduled_at?: string | null
  idempotency_key?: string | null
}

export interface NotificationCampaignPreview {
  title: string
  body: string
  user: { id: number; name: string } | null
}

export interface NotificationCampaignStats {
  counts: NotificationCampaignCounts & {
    by_status: Record<string, number>
  }
  recent_failures: Array<{
    id: number
    user_id: number | null
    name: string | null
    email: string | null
    notification_id: string | null
    status: string
    error: string | null
    failed_at: string | null
  }>
}
