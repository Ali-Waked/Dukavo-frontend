/**
 * Domain value unions.
 *
 * Every one of these mirrors a PHP enum case value on the server. They are
 * types, not constants, so they cost nothing at runtime; the human labels and
 * colour tones that go with them live in `constants/statuses.ts`.
 *
 * Keeping the two apart matters: this file is imported by service signatures
 * and store state, while the label maps are imported only by components that
 * render them.
 */

export type UserStatus = 'active' | 'invited' | 'suspended'
/**
 * The tenant lifecycle. Self-service registrations walk the `pending_*` states
 * in order; a platform operator can reject, approve, suspend and reactivate.
 * The server owns every transition — these values only mirror it.
 */
export type TenantStatus =
  | 'pending_email_verification'
  | 'pending_payment'
  | 'pending_admin_approval'
  | 'active'
  | 'rejected'
  | 'suspended'

export type TenantInvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked'
export type TenantSubscriptionStatus =
  | 'pending_payment'
  | 'active'
  | 'past_due'
  | 'cancelled'
export type StoreStatus = 'active' | 'inactive'
export type ProductStatus = 'draft' | 'active' | 'archived'
export type CustomerStatus = 'active' | 'inactive' | 'blocked'
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
export type PaymentStatus = 'unpaid' | 'partially_paid' | 'paid' | 'refunded'
export type PaymentMethod = 'cod' | 'bank_transfer' | 'online'
export type CartStatus =
  | 'draft'
  | 'pending_confirmation'
  | 'pending_approval'
  | 'converted'
  | 'rejected'
  | 'cancelled'
export type ConversationStatus = 'open' | 'pending' | 'closed'
export type WhatsappStatus = 'pending' | 'connected' | 'disconnected' | 'error'
export type MessageDirection = 'inbound' | 'outbound'
export type MessageType = 'text' | 'image' | 'audio' | 'file' | 'video' | 'template' | 'note' | 'system'
export type InventoryMovementType =
  | 'initial'
  | 'purchase'
  | 'sale'
  | 'return_in'
  | 'return_out'
  | 'adjustment'
  | 'transfer_in'
  | 'transfer_out'
export type RoleScope = 'platform' | 'tenant'
export type Locale = 'en' | 'ar'
export type ThemePreference = 'light' | 'dark' | 'system'
export type Channel = 'whatsapp' | 'web' | 'manual' | 'other'

/* ------------------------------------------------------- lead capture */
export type ContactStatus = 'new' | 'read' | 'replied' | 'closed'
export type NewsletterStatus = 'subscribed' | 'unsubscribed'
export type BillingInterval = 'monthly' | 'yearly' | 'one_time'

/* ------------------------------------------------- newsletter editions */
/**
 * The lifecycle of a written newsletter edition. Distinct from
 * {@link NewsletterStatus}, which is whether an email address is subscribed:
 * one is content, the other is the audience.
 */
export type NewsletterArticleStatus = 'draft' | 'published'

/* ------------------------------------------------------ help centre */
/**
 * The editorial lifecycle of a Help Center article. `in_review` is a real
 * resting state an author chooses, not an automatic gate.
 */
export type HelpArticleStatus = 'draft' | 'in_review' | 'published' | 'archived'

/**
 * Who may read an article. The tiers are cumulative and enforced by the
 * server: a merchant sees everything public and merchants-tier, never the
 * platform tier. A restricted article answers 404, not 403.
 */
export type HelpArticleVisibility = 'public' | 'authenticated' | 'merchants' | 'platform'

/**
 * AI action governance.
 *
 * The classification is declared by the server-side executor, and the status
 * follows a closed lifecycle. Both are mirrored here only for typing; the
 * server remains authoritative over every transition.
 */
export type AiActionClassification =
  | 'read_only'
  | 'suggestion'
  | 'draft_creation'
  | 'reversible_change'
  | 'high_risk'

export type AiActionStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'executed'
  | 'failed'
  | 'expired'

/* ----------------------------------------------------- lost-sale recovery */
export type RecoveryOpportunityStatus =
  | 'eligible'
  | 'contacted'
  | 'snoozed'
  | 'recovered'
  | 'dismissed'
  | 'expired'

export type RecoveryReason =
  | 'abandoned_cart'
  | 'unconfirmed_quote'
  | 'unanswered_inquiry'

export type RecoveryEventType =
  | 'detected'
  | 'assigned'
  | 'contacted'
  | 'responded'
  | 'snoozed'
  | 'reopened'
  | 'dismissed'
  | 'recovered'
  | 'attribution_released'
  | 'expired'
  | 'opted_out'

/* --------------------------------------------------- app distribution */
/** The mobile platform a release targets. Dukavo ships Android and iOS. */
export type AppPlatform = 'android' | 'ios'

/**
 * Where a public download button sends the visitor. An iPhone cannot install
 * from a raw `.ipa` link, so iOS points at an App Store, TestFlight or other
 * legitimate page; Android may also point at a Google Play listing.
 */
export type AppDistributionChannel = 'app_store' | 'testflight' | 'google_play' | 'other'

/**
 * The distribution lifecycle of an application release. At most one release
 * per platform is `published`; publishing a newer build archives the previous
 * one rather than deleting it.
 */
export type AppReleaseStatus = 'draft' | 'published' | 'archived'
