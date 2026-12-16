import type { Component } from 'vue'
import type { MessageKey } from '@/i18n'
import type { BadgeTone } from '@/components/ui/badgeTones'
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  BellOff,
  BellRing,
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleMinus,
  CirclePause,
  CircleX,
  ClipboardCheck,
  Clock,
  CloudOff,
  Eye,
  EyeOff,
  Gauge,
  Gift,
  Globe,
  HelpCircle,
  Hourglass,
  Inbox,
  KeyRound,
  Languages,
  ListOrdered,
  LoaderCircle,
  Lock,
  MailOpen,
  MessageCircle,
  PackageCheck,
  PackageOpen,
  PackagePlus,
  PencilLine,
  Redo2,
  RefreshCw,
  Reply,
  RotateCw,
  Send,
  Settings,
  ShieldAlert,
  ShieldQuestion,
  ShoppingBag,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Target,
  TimerOff,
  Trash2,
  Truck,
  Undo2,
  Unlink,
  Unlock,
  Upload,
  UserPlus,
  Wallet,
  X,
} from '@/components/icons'

/**
 * The status registry: every status the backend can return, with one tone,
 * one icon and one translated label each.
 *
 * Built from the 65 status/state enums in `backend/app/Enums` (2026-12-16)
 * plus the two frontend-only groups `customer` and `movement`. Maintain it by
 * hand: when a backend enum gains a case, add the row here and the
 * `status.<group>.<value>` key to `en.ts` and `ar.ts`; the registry test fails
 * on a missing key. Colour is never the only signal: every status carries an
 * icon and a label. Tones come from the brand-compatible token families only
 * (green, teal, lime, olive, amber, red, neutral); there is no blue or purple.
 *
 * Documented in `docs/05-reference/status-registry.md`.
 */
export interface StatusEntry {
  tone: BadgeTone
  icon: Component
  key: MessageKey
}

export const STATUS_REGISTRY = {
  /** AccountDeletionStatus */
  accountDeletion: {
    requested: { tone: 'warning', icon: Inbox, key: 'status.accountDeletion.requested' },
    pending: { tone: 'warning', icon: Clock, key: 'status.accountDeletion.pending' },
    processing: { tone: 'info', icon: LoaderCircle, key: 'status.accountDeletion.processing' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.accountDeletion.completed' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.accountDeletion.cancelled' },
    blocked: { tone: 'danger', icon: Ban, key: 'status.accountDeletion.blocked' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.accountDeletion.failed' },
  },
  /** AiActionStatus */
  aiAction: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.aiAction.draft' },
    pending_approval: { tone: 'warning', icon: Clock, key: 'status.aiAction.pending_approval' },
    approved: { tone: 'info', icon: CircleCheck, key: 'status.aiAction.approved' },
    rejected: { tone: 'danger', icon: CircleX, key: 'status.aiAction.rejected' },
    executed: { tone: 'success', icon: CircleCheck, key: 'status.aiAction.executed' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.aiAction.failed' },
    expired: { tone: 'neutral', icon: TimerOff, key: 'status.aiAction.expired' },
  },
  /** AiHealthState */
  aiHealth: {
    healthy: { tone: 'success', icon: CircleCheck, key: 'status.aiHealth.healthy' },
    degraded: { tone: 'warning', icon: AlertTriangle, key: 'status.aiHealth.degraded' },
    open: { tone: 'danger', icon: CircleX, key: 'status.aiHealth.open' },
  },
  /** AiProviderState */
  aiProvider: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.aiProvider.active' },
    disabled: { tone: 'neutral', icon: CircleMinus, key: 'status.aiProvider.disabled' },
    not_configured: { tone: 'neutral', icon: Settings, key: 'status.aiProvider.not_configured' },
    not_verified: { tone: 'warning', icon: ShieldQuestion, key: 'status.aiProvider.not_verified' },
    connection_failed: { tone: 'danger', icon: CloudOff, key: 'status.aiProvider.connection_failed' },
    rate_limited: { tone: 'warning', icon: Gauge, key: 'status.aiProvider.rate_limited' },
    configuration_error: { tone: 'danger', icon: Settings, key: 'status.aiProvider.configuration_error' },
    temporarily_unavailable: { tone: 'warning', icon: AlertTriangle, key: 'status.aiProvider.temporarily_unavailable' },
  },
  /** AiRuntimeState */
  aiRuntime: {
    disabled: { tone: 'neutral', icon: CircleMinus, key: 'status.aiRuntime.disabled' },
    not_configured: { tone: 'neutral', icon: Settings, key: 'status.aiRuntime.not_configured' },
    unverified: { tone: 'warning', icon: ShieldQuestion, key: 'status.aiRuntime.unverified' },
    operational: { tone: 'success', icon: CircleCheck, key: 'status.aiRuntime.operational' },
    degraded: { tone: 'warning', icon: AlertTriangle, key: 'status.aiRuntime.degraded' },
    tenant_disabled: { tone: 'neutral', icon: Lock, key: 'status.aiRuntime.tenant_disabled' },
    tenant_not_entitled: { tone: 'neutral', icon: Lock, key: 'status.aiRuntime.tenant_not_entitled' },
  },
  /** AnalyticsInstallationStatus */
  analyticsInstallation: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.analyticsInstallation.active' },
    deactivated: { tone: 'neutral', icon: CircleMinus, key: 'status.analyticsInstallation.deactivated' },
  },
  /** AnalyticsOperationStatus */
  analyticsOperation: {
    pending: { tone: 'warning', icon: Clock, key: 'status.analyticsOperation.pending' },
    running: { tone: 'info', icon: LoaderCircle, key: 'status.analyticsOperation.running' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.analyticsOperation.completed' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.analyticsOperation.failed' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.analyticsOperation.cancelled' },
  },
  /** AnalyticsState */
  analytics: {
    enabled: { tone: 'success', icon: CircleCheck, key: 'status.analytics.enabled' },
    paused: { tone: 'neutral', icon: CirclePause, key: 'status.analytics.paused' },
    disabled: { tone: 'neutral', icon: CircleMinus, key: 'status.analytics.disabled' },
  },
  /** AppReleaseStatus */
  appRelease: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.appRelease.draft' },
    published: { tone: 'success', icon: Globe, key: 'status.appRelease.published' },
    archived: { tone: 'neutral', icon: Archive, key: 'status.appRelease.archived' },
  },
  /** AssistantConversationStatus */
  assistantConversation: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.assistantConversation.active' },
    archived: { tone: 'neutral', icon: Archive, key: 'status.assistantConversation.archived' },
  },
  /** AssistantMessageStatus */
  assistantMessage: {
    complete: { tone: 'success', icon: CircleCheck, key: 'status.assistantMessage.complete' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.assistantMessage.failed' },
  },
  /** AssistantToolStatus */
  assistantTool: {
    ok: { tone: 'success', icon: CircleCheck, key: 'status.assistantTool.ok' },
    empty: { tone: 'neutral', icon: CircleMinus, key: 'status.assistantTool.empty' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.assistantTool.failed' },
    denied: { tone: 'danger', icon: CircleX, key: 'status.assistantTool.denied' },
  },
  /** AutomationInstallationStatus */
  automationInstallation: {
    installed: { tone: 'success', icon: CircleCheck, key: 'status.automationInstallation.installed' },
    disabled: { tone: 'neutral', icon: CircleMinus, key: 'status.automationInstallation.disabled' },
    removed: { tone: 'neutral', icon: Trash2, key: 'status.automationInstallation.removed' },
  },
  /** AutomationRuleStatus */
  automationRule: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.automationRule.active' },
    paused: { tone: 'neutral', icon: CirclePause, key: 'status.automationRule.paused' },
  },
  /** AutomationRunStatus */
  automationRun: {
    running: { tone: 'info', icon: LoaderCircle, key: 'status.automationRun.running' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.automationRun.completed' },
    partial: { tone: 'warning', icon: CircleDashed, key: 'status.automationRun.partial' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.automationRun.failed' },
    skipped: { tone: 'neutral', icon: SkipForward, key: 'status.automationRun.skipped' },
    retrying: { tone: 'warning', icon: RotateCw, key: 'status.automationRun.retrying' },
  },
  /** AutomationTaskStatus */
  automationTask: {
    open: { tone: 'warning', icon: CircleDot, key: 'status.automationTask.open' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.automationTask.completed' },
    dismissed: { tone: 'neutral', icon: X, key: 'status.automationTask.dismissed' },
  },
  /** AutomationTemplateStatus */
  automationTemplate: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.automationTemplate.draft' },
    active: { tone: 'success', icon: CircleCheck, key: 'status.automationTemplate.active' },
    archived: { tone: 'neutral', icon: Archive, key: 'status.automationTemplate.archived' },
  },
  /** BundleStatus */
  bundle: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.bundle.draft' },
    active: { tone: 'success', icon: CircleCheck, key: 'status.bundle.active' },
    archived: { tone: 'neutral', icon: Archive, key: 'status.bundle.archived' },
  },
  /** CalendarEventStatus */
  calendarEvent: {
    confirmed: { tone: 'success', icon: CircleCheck, key: 'status.calendarEvent.confirmed' },
    tentative: { tone: 'warning', icon: CircleDashed, key: 'status.calendarEvent.tentative' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.calendarEvent.cancelled' },
  },
  /** CalendarEventSyncState */
  calendarEventSync: {
    synced: { tone: 'success', icon: RefreshCw, key: 'status.calendarEventSync.synced' },
    pending_push: { tone: 'info', icon: Upload, key: 'status.calendarEventSync.pending_push' },
    conflict: { tone: 'warning', icon: AlertTriangle, key: 'status.calendarEventSync.conflict' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.calendarEventSync.failed' },
  },
  /** CartStatus */
  cart: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.cart.draft' },
    pending_confirmation: { tone: 'warning', icon: Clock, key: 'status.cart.pending_confirmation' },
    pending_approval: { tone: 'warning', icon: Clock, key: 'status.cart.pending_approval' },
    rejected: { tone: 'danger', icon: CircleX, key: 'status.cart.rejected' },
    converted: { tone: 'success', icon: CircleCheck, key: 'status.cart.converted' },
    cancelled: { tone: 'danger', icon: Ban, key: 'status.cart.cancelled' },
  },
  /** ChannelConnectionStatus */
  channelConnection: {
    pending: { tone: 'warning', icon: Clock, key: 'status.channelConnection.pending' },
    connected: { tone: 'success', icon: CircleCheck, key: 'status.channelConnection.connected' },
    disconnected: { tone: 'neutral', icon: Unlink, key: 'status.channelConnection.disconnected' },
    error: { tone: 'danger', icon: CircleX, key: 'status.channelConnection.error' },
  },
  /** ContactStatus */
  contact: {
    new: { tone: 'warning', icon: Inbox, key: 'status.contact.new' },
    read: { tone: 'info', icon: MailOpen, key: 'status.contact.read' },
    replied: { tone: 'success', icon: Reply, key: 'status.contact.replied' },
    closed: { tone: 'neutral', icon: CircleMinus, key: 'status.contact.closed' },
  },
  /** ConversationStatus */
  conversation: {
    open: { tone: 'info', icon: CircleDot, key: 'status.conversation.open' },
    pending: { tone: 'warning', icon: Clock, key: 'status.conversation.pending' },
    closed: { tone: 'neutral', icon: CircleMinus, key: 'status.conversation.closed' },
  },
  /** DataTransferRowStatus */
  dataTransferRow: {
    pending: { tone: 'warning', icon: Clock, key: 'status.dataTransferRow.pending' },
    valid: { tone: 'success', icon: CircleCheck, key: 'status.dataTransferRow.valid' },
    invalid: { tone: 'danger', icon: CircleX, key: 'status.dataTransferRow.invalid' },
    created: { tone: 'success', icon: CircleCheck, key: 'status.dataTransferRow.created' },
    updated: { tone: 'success', icon: RefreshCw, key: 'status.dataTransferRow.updated' },
    skipped: { tone: 'neutral', icon: SkipForward, key: 'status.dataTransferRow.skipped' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.dataTransferRow.failed' },
  },
  /** DataTransferStatus */
  dataTransfer: {
    requested: { tone: 'warning', icon: Inbox, key: 'status.dataTransfer.requested' },
    uploaded: { tone: 'info', icon: Upload, key: 'status.dataTransfer.uploaded' },
    inspecting: { tone: 'info', icon: LoaderCircle, key: 'status.dataTransfer.inspecting' },
    mapping: { tone: 'info', icon: LoaderCircle, key: 'status.dataTransfer.mapping' },
    validating: { tone: 'info', icon: LoaderCircle, key: 'status.dataTransfer.validating' },
    awaiting_confirmation: { tone: 'warning', icon: Hourglass, key: 'status.dataTransfer.awaiting_confirmation' },
    queued: { tone: 'info', icon: ListOrdered, key: 'status.dataTransfer.queued' },
    processing: { tone: 'info', icon: LoaderCircle, key: 'status.dataTransfer.processing' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.dataTransfer.completed' },
    completed_with_errors: { tone: 'warning', icon: AlertTriangle, key: 'status.dataTransfer.completed_with_errors' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.dataTransfer.failed' },
    expired: { tone: 'neutral', icon: TimerOff, key: 'status.dataTransfer.expired' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.dataTransfer.cancelled' },
  },
  /** ExpenseStatus */
  expense: {
    pending: { tone: 'warning', icon: Clock, key: 'status.expense.pending' },
    approved: { tone: 'success', icon: CircleCheck, key: 'status.expense.approved' },
    rejected: { tone: 'danger', icon: CircleX, key: 'status.expense.rejected' },
  },
  /** HelpArticleStatus */
  helpArticle: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.helpArticle.draft' },
    in_review: { tone: 'warning', icon: Eye, key: 'status.helpArticle.in_review' },
    published: { tone: 'success', icon: Globe, key: 'status.helpArticle.published' },
    archived: { tone: 'neutral', icon: Archive, key: 'status.helpArticle.archived' },
  },
  /** IntegrationConnectState */
  integrationConnect: {
    not_connected: { tone: 'neutral', icon: Unlink, key: 'status.integrationConnect.not_connected' },
    setup_required: { tone: 'warning', icon: Settings, key: 'status.integrationConnect.setup_required' },
    pending_authorization: { tone: 'warning', icon: Clock, key: 'status.integrationConnect.pending_authorization' },
    connected: { tone: 'success', icon: CircleCheck, key: 'status.integrationConnect.connected' },
    operational: { tone: 'success', icon: CircleCheck, key: 'status.integrationConnect.operational' },
    degraded: { tone: 'warning', icon: AlertTriangle, key: 'status.integrationConnect.degraded' },
    authentication_expired: { tone: 'danger', icon: KeyRound, key: 'status.integrationConnect.authentication_expired' },
    configuration_error: { tone: 'danger', icon: Settings, key: 'status.integrationConnect.configuration_error' },
    rate_limited: { tone: 'warning', icon: Gauge, key: 'status.integrationConnect.rate_limited' },
    provider_unavailable: { tone: 'danger', icon: CloudOff, key: 'status.integrationConnect.provider_unavailable' },
    disconnected: { tone: 'neutral', icon: Unlink, key: 'status.integrationConnect.disconnected' },
  },
  /** IntegrationConnectionStatus */
  integrationConnection: {
    pending_authorization: { tone: 'warning', icon: Clock, key: 'status.integrationConnection.pending_authorization' },
    connected: { tone: 'success', icon: CircleCheck, key: 'status.integrationConnection.connected' },
    disconnected: { tone: 'neutral', icon: Unlink, key: 'status.integrationConnection.disconnected' },
    error: { tone: 'danger', icon: CircleX, key: 'status.integrationConnection.error' },
  },
  /** IntegrationHealthState */
  integrationHealth: {
    connected: { tone: 'success', icon: CircleCheck, key: 'status.integrationHealth.connected' },
    disconnected: { tone: 'neutral', icon: Unlink, key: 'status.integrationHealth.disconnected' },
    invalid_credentials: { tone: 'danger', icon: KeyRound, key: 'status.integrationHealth.invalid_credentials' },
    rate_limited: { tone: 'warning', icon: Gauge, key: 'status.integrationHealth.rate_limited' },
    service_unavailable: { tone: 'danger', icon: CloudOff, key: 'status.integrationHealth.service_unavailable' },
    configuration_required: { tone: 'warning', icon: Settings, key: 'status.integrationHealth.configuration_required' },
    not_tested: { tone: 'neutral', icon: CircleDashed, key: 'status.integrationHealth.not_tested' },
    disabled: { tone: 'neutral', icon: CircleMinus, key: 'status.integrationHealth.disabled' },
  },
  /** InventoryReservationStatus */
  inventoryReservation: {
    held: { tone: 'warning', icon: Lock, key: 'status.inventoryReservation.held' },
    consumed: { tone: 'success', icon: CircleCheck, key: 'status.inventoryReservation.consumed' },
    released: { tone: 'neutral', icon: Unlock, key: 'status.inventoryReservation.released' },
    expired: { tone: 'neutral', icon: TimerOff, key: 'status.inventoryReservation.expired' },
  },
  /** NewsletterArticleStatus */
  newsletterArticle: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.newsletterArticle.draft' },
    published: { tone: 'success', icon: Globe, key: 'status.newsletterArticle.published' },
  },
  /** NewsletterStatus */
  newsletter: {
    subscribed: { tone: 'success', icon: BellRing, key: 'status.newsletter.subscribed' },
    unsubscribed: { tone: 'neutral', icon: BellOff, key: 'status.newsletter.unsubscribed' },
  },
  /** NotificationCampaignRecipientStatus */
  notificationCampaignRecipient: {
    pending: { tone: 'warning', icon: Clock, key: 'status.notificationCampaignRecipient.pending' },
    queued: { tone: 'info', icon: ListOrdered, key: 'status.notificationCampaignRecipient.queued' },
    sent: { tone: 'success', icon: Send, key: 'status.notificationCampaignRecipient.sent' },
    skipped: { tone: 'neutral', icon: SkipForward, key: 'status.notificationCampaignRecipient.skipped' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.notificationCampaignRecipient.failed' },
  },
  /** NotificationCampaignStatus */
  notificationCampaign: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.notificationCampaign.draft' },
    scheduled: { tone: 'info', icon: CalendarClock, key: 'status.notificationCampaign.scheduled' },
    publishing: { tone: 'info', icon: LoaderCircle, key: 'status.notificationCampaign.publishing' },
    published: { tone: 'success', icon: Globe, key: 'status.notificationCampaign.published' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.notificationCampaign.completed' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.notificationCampaign.cancelled' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.notificationCampaign.failed' },
  },
  /** NotificationDeliveryStatus */
  notificationDelivery: {
    pending: { tone: 'warning', icon: Clock, key: 'status.notificationDelivery.pending' },
    queued: { tone: 'info', icon: ListOrdered, key: 'status.notificationDelivery.queued' },
    processing: { tone: 'info', icon: LoaderCircle, key: 'status.notificationDelivery.processing' },
    sent: { tone: 'success', icon: Send, key: 'status.notificationDelivery.sent' },
    delivered: { tone: 'success', icon: PackageCheck, key: 'status.notificationDelivery.delivered' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.notificationDelivery.failed' },
    skipped: { tone: 'neutral', icon: SkipForward, key: 'status.notificationDelivery.skipped' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.notificationDelivery.cancelled' },
  },
  /** OrderStatus */
  order: {
    pending: { tone: 'warning', icon: Clock, key: 'status.order.pending' },
    confirmed: { tone: 'info', icon: CircleCheck, key: 'status.order.confirmed' },
    processing: { tone: 'info', icon: LoaderCircle, key: 'status.order.processing' },
    shipped: { tone: 'brand', icon: Truck, key: 'status.order.shipped' },
    delivered: { tone: 'success', icon: PackageCheck, key: 'status.order.delivered' },
    cancelled: { tone: 'danger', icon: Ban, key: 'status.order.cancelled' },
  },
  /** PaymentAttemptStatus */
  paymentAttempt: {
    pending: { tone: 'warning', icon: Clock, key: 'status.paymentAttempt.pending' },
    requires_action: { tone: 'warning', icon: AlertCircle, key: 'status.paymentAttempt.requires_action' },
    processing: { tone: 'info', icon: LoaderCircle, key: 'status.paymentAttempt.processing' },
    succeeded: { tone: 'success', icon: CircleCheck, key: 'status.paymentAttempt.succeeded' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.paymentAttempt.failed' },
    cancelled: { tone: 'danger', icon: Ban, key: 'status.paymentAttempt.cancelled' },
    expired: { tone: 'neutral', icon: TimerOff, key: 'status.paymentAttempt.expired' },
  },
  /** PaymentConnectionStatus */
  paymentConnection: {
    pending: { tone: 'warning', icon: Clock, key: 'status.paymentConnection.pending' },
    active: { tone: 'success', icon: CircleCheck, key: 'status.paymentConnection.active' },
    disabled: { tone: 'neutral', icon: CircleMinus, key: 'status.paymentConnection.disabled' },
    revoked: { tone: 'danger', icon: Ban, key: 'status.paymentConnection.revoked' },
  },
  /** PaymentProviderStatus */
  paymentProvider: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.paymentProvider.active' },
    pending: { tone: 'warning', icon: Clock, key: 'status.paymentProvider.pending' },
    inactive: { tone: 'neutral', icon: CircleMinus, key: 'status.paymentProvider.inactive' },
  },
  /** PaymentRefundStatus */
  paymentRefund: {
    pending: { tone: 'warning', icon: Clock, key: 'status.paymentRefund.pending' },
    succeeded: { tone: 'success', icon: CircleCheck, key: 'status.paymentRefund.succeeded' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.paymentRefund.failed' },
  },
  /** PaymentStatus */
  payment: {
    unpaid: { tone: 'danger', icon: Wallet, key: 'status.payment.unpaid' },
    partially_paid: { tone: 'warning', icon: CircleDashed, key: 'status.payment.partially_paid' },
    paid: { tone: 'success', icon: CircleCheck, key: 'status.payment.paid' },
    refunded: { tone: 'neutral', icon: Undo2, key: 'status.payment.refunded' },
  },
  /** PaymentTransactionStatus */
  paymentTransaction: {
    pending: { tone: 'warning', icon: Clock, key: 'status.paymentTransaction.pending' },
    succeeded: { tone: 'success', icon: CircleCheck, key: 'status.paymentTransaction.succeeded' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.paymentTransaction.failed' },
  },
  /** PaymentWebhookStatus */
  paymentWebhook: {
    received: { tone: 'info', icon: PackageOpen, key: 'status.paymentWebhook.received' },
    processed: { tone: 'success', icon: CircleCheck, key: 'status.paymentWebhook.processed' },
    ignored: { tone: 'neutral', icon: EyeOff, key: 'status.paymentWebhook.ignored' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.paymentWebhook.failed' },
  },
  /** PayoutStatus */
  payout: {
    pending: { tone: 'warning', icon: Clock, key: 'status.payout.pending' },
    paid: { tone: 'success', icon: CircleCheck, key: 'status.payout.paid' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.payout.failed' },
  },
  /** ProductStatus */
  product: {
    draft: { tone: 'neutral', icon: PencilLine, key: 'status.product.draft' },
    active: { tone: 'success', icon: CircleCheck, key: 'status.product.active' },
    archived: { tone: 'neutral', icon: Archive, key: 'status.product.archived' },
  },
  /** ReconciliationStatus */
  reconciliation: {
    pending: { tone: 'warning', icon: Clock, key: 'status.reconciliation.pending' },
    matched: { tone: 'success', icon: CircleCheck, key: 'status.reconciliation.matched' },
    discrepancy: { tone: 'warning', icon: AlertTriangle, key: 'status.reconciliation.discrepancy' },
  },
  /** RecoveryOpportunityStatus */
  recoveryOpportunity: {
    eligible: { tone: 'info', icon: Target, key: 'status.recoveryOpportunity.eligible' },
    contacted: { tone: 'info', icon: MessageCircle, key: 'status.recoveryOpportunity.contacted' },
    snoozed: { tone: 'info', icon: Clock, key: 'status.recoveryOpportunity.snoozed' },
    recovered: { tone: 'success', icon: CircleCheck, key: 'status.recoveryOpportunity.recovered' },
    dismissed: { tone: 'neutral', icon: X, key: 'status.recoveryOpportunity.dismissed' },
    expired: { tone: 'neutral', icon: TimerOff, key: 'status.recoveryOpportunity.expired' },
  },
  /** ReturnRequestStatus */
  return: {
    requested: { tone: 'warning', icon: Inbox, key: 'status.return.requested' },
    under_review: { tone: 'warning', icon: Eye, key: 'status.return.under_review' },
    approved: { tone: 'info', icon: CircleCheck, key: 'status.return.approved' },
    awaiting_shipment: { tone: 'warning', icon: Hourglass, key: 'status.return.awaiting_shipment' },
    received: { tone: 'info', icon: PackageOpen, key: 'status.return.received' },
    inspected: { tone: 'info', icon: ClipboardCheck, key: 'status.return.inspected' },
    refund_pending: { tone: 'warning', icon: Undo2, key: 'status.return.refund_pending' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.return.completed' },
    rejected: { tone: 'danger', icon: CircleX, key: 'status.return.rejected' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.return.cancelled' },
  },
  /** SecurityEventStatus */
  securityEvent: {
    success: { tone: 'success', icon: CircleCheck, key: 'status.securityEvent.success' },
    failure: { tone: 'danger', icon: CircleX, key: 'status.securityEvent.failure' },
  },
  /** SettlementStatus */
  settlement: {
    pending: { tone: 'warning', icon: Clock, key: 'status.settlement.pending' },
    settled: { tone: 'success', icon: CircleCheck, key: 'status.settlement.settled' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.settlement.failed' },
  },
  /** SocialAccountStatus */
  socialAccount: {
    pending_authorization: { tone: 'warning', icon: Clock, key: 'status.socialAccount.pending_authorization' },
    connected: { tone: 'success', icon: CircleCheck, key: 'status.socialAccount.connected' },
    disconnected: { tone: 'neutral', icon: Unlink, key: 'status.socialAccount.disconnected' },
    error: { tone: 'danger', icon: CircleX, key: 'status.socialAccount.error' },
  },
  /** SocialCommentModerationState */
  socialCommentModeration: {
    published: { tone: 'success', icon: Globe, key: 'status.socialCommentModeration.published' },
    held_for_review: { tone: 'warning', icon: Eye, key: 'status.socialCommentModeration.held_for_review' },
    likely_spam: { tone: 'warning', icon: ShieldAlert, key: 'status.socialCommentModeration.likely_spam' },
    rejected: { tone: 'danger', icon: CircleX, key: 'status.socialCommentModeration.rejected' },
    unknown: { tone: 'neutral', icon: HelpCircle, key: 'status.socialCommentModeration.unknown' },
  },
  /** SocialHealthState */
  socialHealth: {
    unknown: { tone: 'neutral', icon: HelpCircle, key: 'status.socialHealth.unknown' },
    healthy: { tone: 'success', icon: CircleCheck, key: 'status.socialHealth.healthy' },
    degraded: { tone: 'warning', icon: AlertTriangle, key: 'status.socialHealth.degraded' },
    failing: { tone: 'danger', icon: CircleX, key: 'status.socialHealth.failing' },
  },
  /** SocialSyncRunStatus */
  socialSyncRun: {
    pending: { tone: 'warning', icon: Clock, key: 'status.socialSyncRun.pending' },
    running: { tone: 'info', icon: LoaderCircle, key: 'status.socialSyncRun.running' },
    completed: { tone: 'success', icon: CircleCheck, key: 'status.socialSyncRun.completed' },
    partial: { tone: 'warning', icon: CircleDashed, key: 'status.socialSyncRun.partial' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.socialSyncRun.failed' },
  },
  /** StoreStatus */
  store: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.store.active' },
    inactive: { tone: 'neutral', icon: CircleMinus, key: 'status.store.inactive' },
  },
  /** SubscriptionOverrideStatus */
  subscriptionOverride: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.subscriptionOverride.active' },
    expired: { tone: 'neutral', icon: TimerOff, key: 'status.subscriptionOverride.expired' },
    revoked: { tone: 'danger', icon: Ban, key: 'status.subscriptionOverride.revoked' },
    scheduled: { tone: 'info', icon: CalendarClock, key: 'status.subscriptionOverride.scheduled' },
  },
  /** TenantInvitationStatus */
  invitation: {
    pending: { tone: 'warning', icon: Clock, key: 'status.invitation.pending' },
    accepted: { tone: 'success', icon: CircleCheck, key: 'status.invitation.accepted' },
    revoked: { tone: 'danger', icon: Ban, key: 'status.invitation.revoked' },
    expired: { tone: 'neutral', icon: TimerOff, key: 'status.invitation.expired' },
  },
  /** TenantStatus */
  tenant: {
    pending_email_verification: { tone: 'warning', icon: Clock, key: 'status.tenant.pending_email_verification' },
    pending_payment: { tone: 'warning', icon: Clock, key: 'status.tenant.pending_payment' },
    pending_admin_approval: { tone: 'warning', icon: Clock, key: 'status.tenant.pending_admin_approval' },
    active: { tone: 'success', icon: CircleCheck, key: 'status.tenant.active' },
    rejected: { tone: 'danger', icon: CircleX, key: 'status.tenant.rejected' },
    suspended: { tone: 'danger', icon: Ban, key: 'status.tenant.suspended' },
  },
  /** TenantSubscriptionStatus */
  subscription: {
    pending_payment: { tone: 'warning', icon: Clock, key: 'status.subscription.pending_payment' },
    trial: { tone: 'accent', icon: Sparkles, key: 'status.subscription.trial' },
    active: { tone: 'success', icon: CircleCheck, key: 'status.subscription.active' },
    grace_period: { tone: 'warning', icon: Hourglass, key: 'status.subscription.grace_period' },
    past_due: { tone: 'danger', icon: AlertCircle, key: 'status.subscription.past_due' },
    paused: { tone: 'neutral', icon: CirclePause, key: 'status.subscription.paused' },
    expired: { tone: 'danger', icon: TimerOff, key: 'status.subscription.expired' },
    cancelled: { tone: 'neutral', icon: Ban, key: 'status.subscription.cancelled' },
    free_access: { tone: 'accent', icon: Gift, key: 'status.subscription.free_access' },
  },
  /** TranslationStatus */
  translation: {
    not_translated: { tone: 'neutral', icon: Languages, key: 'status.translation.not_translated' },
    generating: { tone: 'info', icon: LoaderCircle, key: 'status.translation.generating' },
    generated: { tone: 'accent', icon: Sparkles, key: 'status.translation.generated' },
    needs_review: { tone: 'warning', icon: Eye, key: 'status.translation.needs_review' },
    approved: { tone: 'success', icon: CircleCheck, key: 'status.translation.approved' },
    rejected: { tone: 'danger', icon: CircleX, key: 'status.translation.rejected' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.translation.failed' },
    stale: { tone: 'warning', icon: AlertTriangle, key: 'status.translation.stale' },
  },
  /** UserStatus */
  user: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.user.active' },
    invited: { tone: 'info', icon: UserPlus, key: 'status.user.invited' },
    suspended: { tone: 'danger', icon: Ban, key: 'status.user.suspended' },
  },
  /** VoiceMessageStatus */
  voiceMessage: {
    queued: { tone: 'info', icon: ListOrdered, key: 'status.voiceMessage.queued' },
    transcribing: { tone: 'info', icon: LoaderCircle, key: 'status.voiceMessage.transcribing' },
    extracting: { tone: 'info', icon: LoaderCircle, key: 'status.voiceMessage.extracting' },
    ready: { tone: 'success', icon: CircleCheck, key: 'status.voiceMessage.ready' },
    applied: { tone: 'success', icon: CircleCheck, key: 'status.voiceMessage.applied' },
    failed: { tone: 'danger', icon: CircleX, key: 'status.voiceMessage.failed' },
  },
  /** WhatsAppAccountStatus */
  whatsapp: {
    pending: { tone: 'warning', icon: Clock, key: 'status.whatsapp.pending' },
    connected: { tone: 'success', icon: CircleCheck, key: 'status.whatsapp.connected' },
    disconnected: { tone: 'neutral', icon: Unlink, key: 'status.whatsapp.disconnected' },
    error: { tone: 'danger', icon: CircleX, key: 'status.whatsapp.error' },
  },
  /** CustomerStatus (customers.status) */
  customer: {
    active: { tone: 'success', icon: CircleCheck, key: 'status.customer.active' },
    inactive: { tone: 'neutral', icon: CircleMinus, key: 'status.customer.inactive' },
    blocked: { tone: 'danger', icon: Ban, key: 'status.customer.blocked' },
  },
  /** InventoryMovementType */
  movement: {
    initial: { tone: 'brand', icon: PackagePlus, key: 'status.movement.initial' },
    purchase: { tone: 'success', icon: PackagePlus, key: 'status.movement.purchase' },
    sale: { tone: 'info', icon: ShoppingBag, key: 'status.movement.sale' },
    return_in: { tone: 'brand', icon: Undo2, key: 'status.movement.return_in' },
    return_out: { tone: 'warning', icon: Redo2, key: 'status.movement.return_out' },
    adjustment: { tone: 'neutral', icon: SlidersHorizontal, key: 'status.movement.adjustment' },
    transfer_in: { tone: 'brand', icon: ArrowDownLeft, key: 'status.movement.transfer_in' },
    transfer_out: { tone: 'info', icon: ArrowUpRight, key: 'status.movement.transfer_out' },
  },
} as const satisfies Record<string, Record<string, StatusEntry>>

export type StatusGroup = keyof typeof STATUS_REGISTRY

/** The entry for a value, or `null` when the group does not know it (yet). */
export function statusEntry(group: StatusGroup, value: string | null | undefined): StatusEntry | null {
  if (!value) return null
  const entries = STATUS_REGISTRY[group] as Record<string, StatusEntry>
  return entries[value] ?? null
}
