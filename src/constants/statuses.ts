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

import { STATUS_REGISTRY } from './statusRegistry'

/**
 * Status presentation, in one place. The rows now live in
 * `statusRegistry.ts` (every backend status, with an icon); these named maps
 * stay as typed views onto it so existing screens keep their imports.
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

export const ORDER_STATUS: Record<OrderStatus, StatusMeta> = STATUS_REGISTRY.order

export const CART_STATUS: Record<CartStatus, StatusMeta> = STATUS_REGISTRY.cart

export const PAYMENT_STATUS: Record<PaymentStatus, StatusMeta> = STATUS_REGISTRY.payment

export const PRODUCT_STATUS: Record<ProductStatus, StatusMeta> = STATUS_REGISTRY.product

export const CUSTOMER_STATUS: Record<CustomerStatus, StatusMeta> = STATUS_REGISTRY.customer

export const CONVERSATION_STATUS: Record<ConversationStatus, StatusMeta> = STATUS_REGISTRY.conversation

export const USER_STATUS: Record<UserStatus, StatusMeta> = STATUS_REGISTRY.user

export const STORE_STATUS: Record<StoreStatus, StatusMeta> = STATUS_REGISTRY.store

export const TENANT_STATUS: Record<TenantStatus, StatusMeta> = STATUS_REGISTRY.tenant

export const TENANT_INVITATION_STATUS: Record<TenantInvitationStatus, StatusMeta> = STATUS_REGISTRY.invitation

export const TENANT_SUBSCRIPTION_STATUS: Record<TenantSubscriptionStatus, StatusMeta> = STATUS_REGISTRY.subscription

export const WHATSAPP_STATUS: Record<WhatsappStatus, StatusMeta> = STATUS_REGISTRY.whatsapp

export const MOVEMENT_TYPE: Record<InventoryMovementType, StatusMeta> = STATUS_REGISTRY.movement

export const AI_ACTION_STATUS: Record<AiActionStatus, StatusMeta> = STATUS_REGISTRY.aiAction

export const CONTACT_STATUS: Record<ContactStatus, StatusMeta> = STATUS_REGISTRY.contact

export const NEWSLETTER_STATUS: Record<NewsletterStatus, StatusMeta> = STATUS_REGISTRY.newsletter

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
export const APP_RELEASE_STATUS: Record<AppReleaseStatus, StatusMeta> = STATUS_REGISTRY.appRelease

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
