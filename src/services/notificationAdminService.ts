import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  EmailTemplate,
  EmailTemplateDraft,
  EmailTemplateList,
  EmailTemplateLocale,
  EmailTemplatePreview,
  EmailTemplateTestResult,
  NotificationDelivery,
  NotificationDeliveryFilters,
  NotificationOpsSummary,
} from '@/types/notificationAdmin'

/**
 * Platform notification administration.
 *
 * Only a platform operator with `notifications.view` / `notifications.manage`
 * can reach these routes. The backend enforces the permission on every call;
 * hiding a nav item is a convenience, never the security boundary.
 */

const TEMPLATES = '/platform/email-templates'
const DELIVERIES = '/platform/notification-deliveries'

export function fetchEmailTemplates(): Promise<EmailTemplateList> {
  return api.get<EmailTemplateList>(TEMPLATES)
}

export function fetchEmailTemplate(key: string): Promise<EmailTemplate> {
  return api.get<EmailTemplate>(`${TEMPLATES}/${key}`)
}

export function updateEmailTemplate(
  key: string,
  payload: EmailTemplateDraft,
): Promise<EmailTemplate> {
  return api.patch<EmailTemplate>(`${TEMPLATES}/${key}`, payload)
}

export function restoreEmailTemplate(key: string): Promise<EmailTemplate> {
  return api.post<EmailTemplate>(`${TEMPLATES}/${key}/restore`)
}

export function previewEmailTemplate(
  key: string,
  payload: { locale: EmailTemplateLocale } & EmailTemplateDraft,
): Promise<EmailTemplatePreview> {
  return api.post<EmailTemplatePreview>(`${TEMPLATES}/${key}/preview`, payload)
}

export function testEmailTemplate(
  key: string,
  payload: { locale: EmailTemplateLocale; email?: string | null },
): Promise<EmailTemplateTestResult> {
  return api.post<EmailTemplateTestResult>(`${TEMPLATES}/${key}/test`, payload)
}

export function fetchNotificationDeliveries(
  filters: NotificationDeliveryFilters = {},
): Promise<Paginated<NotificationDelivery>> {
  return api.list<NotificationDelivery>(DELIVERIES, { ...filters })
}

export function fetchNotificationOps(): Promise<NotificationOpsSummary> {
  return api.get<NotificationOpsSummary>('/platform/notification-ops')
}

export function fetchNotificationDelivery(id: number): Promise<NotificationDelivery> {
  return api.get<NotificationDelivery>(`${DELIVERIES}/${id}`)
}

export function retryNotificationDelivery(id: number): Promise<NotificationDelivery> {
  return api.post<NotificationDelivery>(`${DELIVERIES}/${id}/retry`)
}
