import type { MessageKey } from '@/i18n'
import type {
  BillingInterval,
  CartStatus,
  ContactStatus,
  ConversationStatus,
  CustomerStatus,
  InventoryMovementType,
  NewsletterStatus,
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  StoreStatus,
  TenantStatus,
  TenantInvitationStatus,
  TenantSubscriptionStatus,
  AiActionStatus,
  UserStatus,
  WhatsappStatus,
  AppReleaseStatus,
} from '@/types/enums'

/**
 * Status presentation, in one place.
 *
 * Colour and copy for a status are decided here rather than at the call site,
 * so "delivered" looks and reads the same on the orders table, the order
 * detail, the dashboard widget and the export. Adding a server status without a
 * row here is a type error, which is exactly the failure we want to catch
 * before it reaches a screen.
 *
 * `tone` maps to a token family (`text-danger-ink`, `bg-danger-soft`, …), never
 * to a hex value — the palette itself lives in `tokens.css`.
 */

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'accent'

export interface StatusMeta {
  tone: Tone
  key: MessageKey
}

export const ORDER_STATUS: Record<OrderStatus, StatusMeta> = {
  pending: { tone: 'warning', key: 'status.order.pending' },
  confirmed: { tone: 'info', key: 'status.order.confirmed' },
  processing: { tone: 'info', key: 'status.order.processing' },
  shipped: { tone: 'brand', key: 'status.order.shipped' },
  delivered: { tone: 'success', key: 'status.order.delivered' },
  cancelled: { tone: 'danger', key: 'status.order.cancelled' },
}

export const CART_STATUS: Record<CartStatus, StatusMeta> = {
  draft: { tone: 'neutral', key: 'status.cart.draft' },
  pending_confirmation: { tone: 'warning', key: 'status.cart.pending_confirmation' },
  pending_approval: { tone: 'warning', key: 'status.cart.pending_approval' },
  converted: { tone: 'success', key: 'status.cart.converted' },
  rejected: { tone: 'danger', key: 'status.cart.rejected' },
  cancelled: { tone: 'danger', key: 'status.cart.cancelled' },
}

export const PAYMENT_STATUS: Record<PaymentStatus, StatusMeta> = {
  unpaid: { tone: 'danger', key: 'status.payment.unpaid' },
  partially_paid: { tone: 'warning', key: 'status.payment.partially_paid' },
  paid: { tone: 'success', key: 'status.payment.paid' },
  refunded: { tone: 'neutral', key: 'status.payment.refunded' },
}

export const PRODUCT_STATUS: Record<ProductStatus, StatusMeta> = {
  draft: { tone: 'neutral', key: 'status.product.draft' },
  active: { tone: 'success', key: 'status.product.active' },
  archived: { tone: 'neutral', key: 'status.product.archived' },
}

export const CUSTOMER_STATUS: Record<CustomerStatus, StatusMeta> = {
  active: { tone: 'success', key: 'status.customer.active' },
  inactive: { tone: 'neutral', key: 'status.customer.inactive' },
  blocked: { tone: 'danger', key: 'status.customer.blocked' },
}

export const CONVERSATION_STATUS: Record<ConversationStatus, StatusMeta> = {
  open: { tone: 'info', key: 'status.conversation.open' },
  pending: { tone: 'warning', key: 'status.conversation.pending' },
  closed: { tone: 'neutral', key: 'status.conversation.closed' },
}

export const USER_STATUS: Record<UserStatus, StatusMeta> = {
  active: { tone: 'success', key: 'status.user.active' },
  invited: { tone: 'info', key: 'status.user.invited' },
  suspended: { tone: 'danger', key: 'status.user.suspended' },
}

export const STORE_STATUS: Record<StoreStatus, StatusMeta> = {
  active: { tone: 'success', key: 'status.store.active' },
  inactive: { tone: 'neutral', key: 'status.store.inactive' },
}

export const TENANT_STATUS: Record<TenantStatus, StatusMeta> = {
  pending_email_verification: {
    tone: 'warning',
    key: 'status.tenant.pending_email_verification',
  },
  pending_payment: { tone: 'warning', key: 'status.tenant.pending_payment' },
  pending_admin_approval: { tone: 'warning', key: 'status.tenant.pending_admin_approval' },
  active: { tone: 'success', key: 'status.tenant.active' },
  rejected: { tone: 'danger', key: 'status.tenant.rejected' },
  suspended: { tone: 'danger', key: 'status.tenant.suspended' },
}

export const TENANT_INVITATION_STATUS: Record<TenantInvitationStatus, StatusMeta> = {
  pending: { tone: 'warning', key: 'status.invitation.pending' },
  accepted: { tone: 'success', key: 'status.invitation.accepted' },
  expired: { tone: 'neutral', key: 'status.invitation.expired' },
  revoked: { tone: 'danger', key: 'status.invitation.revoked' },
}

export const TENANT_SUBSCRIPTION_STATUS: Record<TenantSubscriptionStatus, StatusMeta> = {
  pending_payment: { tone: 'warning', key: 'status.subscription.pending_payment' },
  active: { tone: 'success', key: 'status.subscription.active' },
  past_due: { tone: 'danger', key: 'status.subscription.past_due' },
  cancelled: { tone: 'neutral', key: 'status.subscription.cancelled' },
}

export const WHATSAPP_STATUS: Record<WhatsappStatus, StatusMeta> = {
  pending: { tone: 'warning', key: 'status.whatsapp.pending' },
  connected: { tone: 'success', key: 'status.whatsapp.connected' },
  disconnected: { tone: 'neutral', key: 'status.whatsapp.disconnected' },
  error: { tone: 'danger', key: 'status.whatsapp.error' },
}

export const MOVEMENT_TYPE: Record<InventoryMovementType, StatusMeta> = {
  initial: { tone: 'brand', key: 'status.movement.initial' },
  purchase: { tone: 'success', key: 'status.movement.purchase' },
  sale: { tone: 'info', key: 'status.movement.sale' },
  return_in: { tone: 'brand', key: 'status.movement.return_in' },
  return_out: { tone: 'warning', key: 'status.movement.return_out' },
  adjustment: { tone: 'neutral', key: 'status.movement.adjustment' },
  transfer_in: { tone: 'brand', key: 'status.movement.transfer_in' },
  transfer_out: { tone: 'info', key: 'status.movement.transfer_out' },
}

export const AI_ACTION_STATUS: Record<AiActionStatus, StatusMeta> = {
  draft: { tone: 'neutral', key: 'status.aiAction.draft' },
  pending_approval: { tone: 'warning', key: 'status.aiAction.pending_approval' },
  approved: { tone: 'info', key: 'status.aiAction.approved' },
  rejected: { tone: 'danger', key: 'status.aiAction.rejected' },
  executed: { tone: 'success', key: 'status.aiAction.executed' },
  failed: { tone: 'danger', key: 'status.aiAction.failed' },
  expired: { tone: 'neutral', key: 'status.aiAction.expired' },
}

export const CONTACT_STATUS: Record<ContactStatus, StatusMeta> = {
  new: { tone: 'warning', key: 'status.contact.new' },
  read: { tone: 'info', key: 'status.contact.read' },
  replied: { tone: 'success', key: 'status.contact.replied' },
  closed: { tone: 'neutral', key: 'status.contact.closed' },
}

export const NEWSLETTER_STATUS: Record<NewsletterStatus, StatusMeta> = {
  subscribed: { tone: 'success', key: 'status.newsletter.subscribed' },
  unsubscribed: { tone: 'neutral', key: 'status.newsletter.unsubscribed' },
}

/** Billing cadence, guided by its own label rather than a status tone. */
export const BILLING_INTERVAL: Record<BillingInterval, StatusMeta> = {
  monthly: { tone: 'brand', key: 'billing.monthly' },
  yearly: { tone: 'success', key: 'billing.yearly' },
  one_time: { tone: 'neutral', key: 'billing.one_time' },
}

/**
 * The distribution lifecycle of a mobile release. `published` is the single
 * release the public download page serves; `archived` is history that is kept,
 * never deleted.
 */
export const APP_RELEASE_STATUS: Record<AppReleaseStatus, StatusMeta> = {
  draft: { tone: 'neutral', key: 'status.appRelease.draft' },
  published: { tone: 'success', key: 'status.appRelease.published' },
  archived: { tone: 'neutral', key: 'status.appRelease.archived' },
}

/**
 * Look up status metadata without a specific type in hand — used by generic
 * cell renderers that receive a column definition rather than a concrete field.
 */
export function statusMeta(
  value: string,
  group: Record<string, StatusMeta> = {},
): StatusMeta | null {
  return group[value] ?? null
}

/** Filter options for a status set, in declaration order. */
export function statusOptions<T extends string>(group: Record<T, StatusMeta>): Array<{
  value: T
  meta: StatusMeta
}> {
  return Object.entries(group).map(([value, meta]) => ({
    value: value as T,
    meta: meta as StatusMeta,
  }))
}
