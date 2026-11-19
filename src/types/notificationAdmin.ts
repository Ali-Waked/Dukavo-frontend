/**
 * Platform notification administration wire types.
 *
 * Two operator-only surfaces live here: the email template catalogue and the
 * delivery ledger. Neither carries private notification bodies — the template
 * catalogue exposes controlled copy and sample data, and a delivery row shows
 * only a masked destination and the provider's answer.
 */

export type EmailTemplateLocale = 'en' | 'ar'

export type EmailTemplateKind = 'account' | 'notification'

export type EmailTemplateField = 'subject' | 'heading' | 'intro'

export type EmailTemplateCopy = Record<EmailTemplateLocale, string>

export type EmailTemplateStoredCopy = Partial<EmailTemplateCopy>

export interface EmailTemplate {
  key: string
  kind: EmailTemplateKind
  group: string
  optional: boolean
  enabled: boolean
  variables: string[]
  label: string
  sample: Record<string, string | number>
  defaults: Record<EmailTemplateField, EmailTemplateCopy>
  overrides: Record<EmailTemplateField, EmailTemplateStoredCopy>
  effective: Record<EmailTemplateField, EmailTemplateCopy>
  updated_at: string | null
  updated_by: number | null
}

export interface EmailTemplateList {
  templates: EmailTemplate[]
  locales: EmailTemplateLocale[]
}

/** Unsaved copy sent with a preview request; an empty value falls back to the default. */
export interface EmailTemplateDraft {
  subject?: EmailTemplateStoredCopy
  heading?: EmailTemplateStoredCopy
  intro?: EmailTemplateStoredCopy
  enabled?: boolean
}

export interface EmailTemplatePreview {
  locale: EmailTemplateLocale
  subject: string
  html: string
  text: string
  content: {
    dir?: 'ltr' | 'rtl'
    heading?: string
    intro?: string
    [key: string]: unknown
  }
}

export interface EmailTemplateTestResult {
  email: string
  locale: EmailTemplateLocale
  subject: string
  template: string
  transport: string
  /** Provider acceptance is not proof of delivery; the backend always reports false. */
  delivery_confirmed: boolean
}

export type NotificationDeliveryStatus =
  | 'pending'
  | 'queued'
  | 'processing'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'skipped'
  | 'cancelled'

export type NotificationDeliveryChannel = 'mail' | 'push' | 'whatsapp'

export type NotificationFailureType = 'temporary' | 'permanent' | null

export interface NotificationDeliveryRecipient {
  id: number | null
  name: string | null
  /** Masked destination, such as `m•••@example.test`. */
  ref: string | null
}

export interface NotificationDelivery {
  id: number
  notification_id: string | null
  event_key: string | null
  channel: NotificationDeliveryChannel
  provider: string
  status: NotificationDeliveryStatus
  status_label: string
  attempts: number
  recipient: NotificationDeliveryRecipient
  tenant: { id: number; name: string } | null
  error: string | null
  failure_type: NotificationFailureType
  provider_message_id: string | null
  queued_at: string | null
  sent_at: string | null
  delivered_at: string | null
  failed_at: string | null
  created_at: string | null
  retryable: boolean
}

export interface NotificationDeliveryFilters {
  status?: NotificationDeliveryStatus | ''
  channel?: NotificationDeliveryChannel | ''
  event_key?: string
  notification_id?: string
  tenant_id?: number | ''
  search?: string
  from?: string
  to?: string
  page?: number
  per_page?: number
}

/**
 * A compact operational summary for the notification console.
 *
 * Counts only: no recipient identity, token or message body crosses this
 * surface. It exists so an operator can tell a quiet platform from a broken
 * one before paginating through the delivery ledger.
 */
export interface NotificationOpsSummary {
  window_hours: number
  devices: {
    total: number
    active: number
    revoked: number
    seen_last_24h: number
    by_platform: Record<string, number>
  }
  deliveries: {
    total: number
    failed: number
    sent: number
    skipped: number
    retryable_failures: number
    by_channel: Record<string, number>
    by_status: Record<string, number>
  }
  notifications: {
    created_last_24h: number
  }
}
