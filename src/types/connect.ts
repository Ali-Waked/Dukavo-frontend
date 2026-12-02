/**
 * Dukavo Connect — the integration marketplace, guided setup and connection
 * manager.
 *
 * These types mirror the API exactly. Credential *values* never appear here:
 * a credential field says whether a value is stored, never what it is, and the
 * connection's `credential_keys` are names only.
 *
 * Every `state`, `availability` and `health` value is computed on the server
 * from a stored record and the last real provider check. The UI never derives
 * its own status, so a saved credential can never be rendered as working.
 */

export type ConnectSource = 'channel' | 'ai' | 'payment' | 'calendar' | 'storage'

export type ConnectAvailability =
  | 'available'
  | 'disabled'
  | 'awaiting_configuration'
  | 'awaiting_provider_access'

export type ConnectState =
  | 'not_connected'
  | 'setup_required'
  | 'pending_authorization'
  | 'connected'
  | 'operational'
  | 'degraded'
  | 'authentication_expired'
  | 'configuration_error'
  | 'rate_limited'
  | 'provider_unavailable'
  | 'disconnected'

export type ConnectHealthState =
  | 'connected'
  | 'not_tested'
  | 'disconnected'
  | 'configuration_required'
  | 'invalid_credentials'
  | 'rate_limited'
  | 'unavailable'
  | 'disabled'

export type ConnectConnectionStatus =
  | 'pending_authorization'
  | 'connected'
  | 'disconnected'
  | 'error'

export type ConnectTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral'

export interface ConnectCapability {
  key: string
  label: string
  label_ar: string
}

export interface ConnectRequirement {
  key: string
  label: string
  label_ar: string
}

export interface ConnectOfficialLink {
  label: string
  label_ar?: string | null
  purpose: string
  purpose_ar?: string | null
  url: string
  last_verified_at?: string | null
  verification?: 'verified' | 'unverified' | 'blocked' | string | null
  locale?: 'en' | 'ar' | string | null
}

export interface ConnectCredentialField {
  key: string
  label: string
  label_ar: string
  secret: boolean
  required: boolean
  help: string
  help_ar: string
  type: string
  /** Whether the server already holds a value. The value itself never arrives. */
  configured?: boolean
}

export interface ConnectFix {
  code: string
  cause_en: string
  cause_ar: string
  steps_en: string[]
  steps_ar: string[]
  guide_url: string
  retry: boolean
  support: boolean
}

export interface ConnectConnection {
  id: number
  provider_key: string
  source: ConnectSource | string
  store_id: number | null
  store_name: string | null
  account_label: string | null
  external_account_id: string | null
  status: ConnectConnectionStatus | string
  status_label: string
  health: ConnectHealthState | string
  health_label: string
  state: ConnectState | string
  state_label: string
  state_label_ar: string
  state_tone: ConnectTone | string
  ownership: string
  credential_keys: string[]
  has_credentials: boolean
  capabilities: string[] | Record<string, unknown>
  error_code: string | null
  error_message: string | null
  fix: ConnectFix | null
  manage_url: string
  connected_at: string | null
  last_checked_at: string | null
  last_synced_at: string | null
  /** Present on provider detail responses only, with stored values masked. */
  credential_fields?: ConnectCredentialField[]
}

export interface ConnectGuideStep {
  id: number | null
  position: number
  title: string
  title_ar: string | null
  body: string
  body_ar: string | null
  external_url: string | null
  external_label: string | null
  external_label_ar: string | null
  requires_credential: boolean
  estimated_minutes: number | null
}

export interface ConnectGuideArticle {
  slug: string
  title: string
  title_ar: string | null
  excerpt: string | null
  excerpt_ar: string | null
  body: string | null
  body_ar: string | null
  video_url: string | null
  published_at: string | null
  updated_at: string | null
  url: string
}

export interface ConnectGuide {
  provider_key: string
  article: ConnectGuideArticle | null
  steps: ConnectGuideStep[]
  links: ConnectOfficialLink[]
  /** `authored` once an operator publishes steps; `generated` before that. */
  source: 'authored' | 'generated'
}

export interface ConnectEntitlementSync {
  pull: boolean
  push: boolean
  incremental: boolean
  recurring: boolean
}

/**
 * What the workspace's plan actually allows.
 *
 * `enforced: false` means no plan block is active and the platform defaults
 * apply. The API never returns a plan name or price here; the UI must not infer
 * a commercial offer from it.
 */
export interface ConnectEntitlement {
  enabled: boolean
  providers: string[]
  ai_providers: string[]
  max_connections: number
  capabilities: string[]
  sync: ConnectEntitlementSync
  enforced: boolean
  source: string
  upgrade: {
    required: boolean
    message_en: string
    message_ar: string
  }
  provider_allowed?: boolean
  allowed?: boolean
  connection_limit_reached?: boolean
}

export interface ConnectProvider {
  key: string
  name: string
  name_ar: string
  category: string
  category_label: string
  category_label_ar: string
  category_icon: string
  source: ConnectSource | string
  audience: 'merchant' | 'platform' | 'both'
  summary: string
  summary_ar: string
  value: string
  value_ar: string
  ownership: 'merchant' | 'platform' | 'both' | string
  ownership_label: string
  ownership_label_ar: string
  setup_type: string
  setup_type_label: string
  setup_type_label_ar: string
  difficulty: string
  difficulty_label: string
  difficulty_label_ar: string
  estimated_minutes: number | null
  capabilities: ConnectCapability[]
  requirements: ConnectRequirement[]
  website_url: string | null
  docs_url: string | null
  links: ConnectOfficialLink[]
  fields: ConnectCredentialField[]
  featured: boolean
  sort_order: number
  feature_flag: string | null
  implementation_status: 'implemented' | 'partial' | 'awaiting_provider_access' | string
  notes: string | null
  availability: ConnectAvailability | string
  availability_label: string | null
  availability_label_ar: string | null
  connectable: boolean
  availability_reason: { en: string; ar: string } | null
  connectable_reason: { en: string; ar: string } | null
  entitlement: ConnectEntitlement
  connections: ConnectConnection[]
  connection_count: number
  connected_count: number
  state: ConnectState | string
  state_label: string
  state_label_ar: string
  state_tone: ConnectTone | string
  guide_available: boolean
  step_count: number
  /** Workspace-level effective decision returned by the marketplace payload. */
  effective_policy?: ConnectEffectivePolicyDecision
}

export interface ConnectProviderDetail extends ConnectProvider {
  guide: ConnectGuide
  credential_fields: ConnectCredentialField[]
  platform_configured: boolean
  managed_by_platform: boolean
  merchant_policy?: MerchantConnectPolicyStatus
}

export interface ConnectCategory {
  key: string
  label: string
  label_ar: string
  icon: string
  count: number
}

export interface ConnectHealthProvider extends ConnectProvider {}

export interface ConnectHealth {
  total: number
  operational: number
  needs_attention: number
  providers: ConnectHealthProvider[]
}

export interface ConnectSetupStep {
  key: string
  label: string
  label_ar: string
  detail: string
  detail_ar: string
  done: boolean
  optional: boolean
  action_url: string
}

export interface ConnectSetupNextStep {
  key: string
  label: string
  label_ar: string
  action_url: string
}

export interface ConnectSetup {
  steps: ConnectSetupStep[]
  core_total: number
  core_completed: number
  optional_total: number
  percent: number
  is_complete: boolean
  next_step: ConnectSetupNextStep | null
  dismissed: boolean
  dismissed_at: string | null
}

export interface ConnectCatalogue {
  categories: ConnectCategory[]
  providers: ConnectProvider[]
  health: ConnectHealth
  setup: ConnectSetup
  launch_policy?: ConnectLaunchPolicySnapshot
  merchant_policy?: MerchantConnectPolicyStatus
}

/* -------------------------------------------------------------- launch policy */

export interface ConnectLaunchPolicySnapshot {
  enabled: boolean
  mode: 'zero_cost_launch' | 'normal' | string
  allowed_providers: string[]
  blocked_operations: string[]
  message_en: string
  message_ar: string
  source: string
  source_label: string
  last_updated_at: string | null
  last_updated_by: string | null
}

export interface ConnectLaunchPolicyDecision {
  allowed: boolean
  reason_en: string | null
  reason_ar: string | null
  code: string | null
}

export interface ConnectLaunchPolicyPayload {
  enabled: boolean
  allowed_providers: string
  blocked_operations: string
}

export interface ConnectLaunchPolicyPreview {
  launch_policy: ConnectLaunchPolicySnapshot
  providers: PlatformConnectProvider[]
}

export interface ConnectLaunchPolicyHistoryRow {
  id: number
  action: string
  action_label: string
  key: string | null
  old_values: Record<string, unknown>
  new_values: Record<string, unknown>
  actor: { id: number; name: string; email: string } | null
  created_at: string | null
}

/* --------------------------------------------------------- merchant policy */

/**
 * A decision returned by the server after platform and merchant policy layers.
 * `source` names which layer refused it, or `allowed` when nothing did.
 */
export interface ConnectEffectivePolicyDecision extends ConnectLaunchPolicyDecision {
  source: 'platform' | 'merchant' | 'allowed' | string
}

export interface MerchantConnectPolicySettings {
  connect_enabled: boolean
  blocked_providers: string[]
  blocked_operations: string[]
}

export interface MerchantConnectPolicyProvider {
  key: string
  name: string
  name_ar: string
  source: string
  decision: ConnectEffectivePolicyDecision
  supported_operations: string[]
}

/** Configuration and server-computed decisions for one workspace or store. */
export interface MerchantConnectPolicyStatus {
  scope: 'tenant' | 'store' | string
  source: 'default' | 'tenant' | 'store' | string
  store: { id: number | null; name: string }
  settings: MerchantConnectPolicySettings
  effective_settings: MerchantConnectPolicySettings
  updated_at: string | null
  updated_by: string | null
  platform_policy: ConnectLaunchPolicySnapshot
  providers: MerchantConnectPolicyProvider[]
  enforceable_operations: string[]
}

export interface MerchantConnectPolicyPayload {
  connect_enabled?: boolean
  blocked_providers?: string[]
  blocked_operations?: string[]
}

/* ------------------------------------------------------------------- usage */

export type ConnectUsagePeriod = '7d' | '30d' | '90d' | 'custom'

export type ConnectUsageStatus = 'success' | 'failed' | 'partial' | 'pending'

/**
 * Read-only filters for the Connect usage ledger.
 *
 * A tenant id is accepted only on the platform surface; the merchant endpoint
 * resolves the tenant from the authenticated request context. Every amount in
 * the response is computed by the server from stored rows, never by this client.
 */
export interface ConnectUsageQuery {
  period?: ConnectUsagePeriod
  from?: string
  to?: string
  tenant_id?: number
  store_id?: number
  provider?: string
  operation?: string
  channel?: string
  status?: ConnectUsageStatus
}

export interface ConnectUsageBreakdown {
  provider?: string
  operation?: string
  unit?: string
  store_id?: number
  tenant_id?: number
  tenant_name?: string
  events: number
  failures?: number
  quantity?: number
  estimated_cost_usd: number
}

export interface ConnectUsageDailyRow {
  date: string
  events: number
  failures: number
  estimated_cost_usd: number
}

export interface ConnectUsageEventRow {
  id: number
  occurred_at: string | null
  tenant_id: number | null
  store_id: number | null
  provider: string | null
  channel: string | null
  operation: string
  status: string
  quantity: number
  unit: string
  total_tokens: number
  estimated_cost: number | null
  cost_kind: string
  currency: string
}

export interface ConnectUsageSummary {
  period: { from: string; to: string }
  events: number
  requests: number
  successes: number
  failures: number
  partial: number
  pending: number
  tokens: number
  estimated_cost_usd: number
  priced_events: number
  unpriced_events: number
  non_usd_events: number
  unique_tenants: number
  by_provider: ConnectUsageBreakdown[]
  by_operation: ConnectUsageBreakdown[]
  by_unit: ConnectUsageBreakdown[]
  daily: ConnectUsageDailyRow[]
  by_store: ConnectUsageBreakdown[]
  by_tenant: ConnectUsageBreakdown[]
  recent_events: ConnectUsageEventRow[]
  cost_is_estimate: boolean
}

/* ------------------------------------------------------------------ quotas */

/** One server-resolved cap in the effective Connect quota position. */
export interface ConnectQuotaCap {
  limit: number
  used: number
  remaining: number | null
  percent: number | null
  warning: boolean
  /** False when this page has no server-known user or store scope to display. */
  applicable: boolean
  window: 'day' | 'month' | string
  scope: 'tenant' | 'user' | 'store' | string
  metric: 'events' | 'tokens' | 'cost_usd' | string
  source: 'platform' | 'plan' | string
}

/**
 * The current quota position for one tenant and optional store scope.
 *
 * Every figure is calculated from server entitlements, platform settings and
 * the canonical usage ledger. Zero limits mean unlimited; a cost figure is an
 * operator estimate, never an invoice.
 */
export interface ConnectQuotaSnapshot {
  tenant_id: number
  store_id: number | null
  enforcement_enabled: boolean
  warning_ratio: number
  reservation_ttl_seconds: number
  cost_is_estimate: boolean
  caps: Record<
    | 'daily_events'
    | 'daily_tokens'
    | 'daily_cost_usd'
    | 'monthly_cost_usd'
    | 'per_user_daily_events'
    | 'per_store_daily_events',
    ConnectQuotaCap
  >
  plan_limits: Record<string, unknown> | null
}

/** The merchant endpoint fixes the tenant from the authenticated context. */
export interface ConnectQuotaQuery {
  store_id?: number
}

/** The platform endpoint may choose a workspace, then validate its store. */
export interface PlatformConnectQuotaQuery extends ConnectQuotaQuery {
  tenant_id: number
}

export type ConnectQuotaSettingField =
  | 'enforcement_enabled'
  | 'warning_ratio'
  | 'reservation_ttl_seconds'
  | 'default_daily_events'
  | 'default_daily_tokens'
  | 'default_daily_cost_usd'
  | 'default_monthly_cost_usd'
  | 'default_per_user_daily_events'
  | 'default_per_store_daily_events'

/** A registered platform configuration row rendered by the quota console. */
export interface ConnectQuotaSetting {
  key: string
  field: ConnectQuotaSettingField
  category: string
  group: string | null
  type: string
  label: string
  label_ar: string | null
  description: string | null
  description_ar: string | null
  value: boolean | number | string | null
  source: string
  source_label: string
  configured: boolean
  editable: boolean
  is_secret: boolean
  secret_hint: string | null
  requires_restart: boolean
  options: Array<{ value: string; label: string }> | null
  min: number | null
  max: number | null
  max_length: number | null
  default: boolean | number | string | null
  env_key: string | null
}

export interface ConnectQuotaSettingsResponse {
  settings: ConnectQuotaSetting[]
}

export interface ConnectQuotaSettingsPayload {
  enforcement_enabled: boolean
  warning_ratio: number
  reservation_ttl_seconds: number
  default_daily_events: number
  default_daily_tokens: number
  default_daily_cost_usd: number
  default_monthly_cost_usd: number
  default_per_user_daily_events: number
  default_per_store_daily_events: number
}

/* ------------------------------------------------------------------ writes */

export interface ConnectProviderPayload {
  name?: string | null
  store_id?: number | null
  credentials?: Record<string, string>
}

export interface ConnectResult {
  connection: ConnectConnection | null
  authorization_url: string | null
  pending: boolean
}

export interface ConnectConnectionPayload {
  name?: string | null
  store_id?: number | null
  credentials?: Record<string, string>
}

/* ---------------------------------------------------------------- calendar */

export type ConnectCalendarSyncState = 'synced' | 'pending_push' | 'conflict' | 'failed'

export type ConnectCalendarOrigin = 'dukavo' | 'google'

export type ConnectCalendarEventStatus = 'confirmed' | 'tentative' | 'cancelled'

export interface ConnectCalendarEvent {
  id: number
  connection_id: number
  title: string
  description: string | null
  location: string | null
  starts_at: string | null
  ends_at: string | null
  all_day: boolean
  timezone: string | null
  recurrence: string[] | null
  status: ConnectCalendarEventStatus | string
  origin: ConnectCalendarOrigin | string
  sync_state: ConnectCalendarSyncState | string
  sync_state_label: string
  sync_state_label_ar: string
  error_code: string | null
  error_message: string | null
  last_synced_at: string | null
  /** Google series and instances are read-only here; edit them in Google. */
  recurring: boolean
  editable: boolean
  conflict: boolean
}

export interface ConnectCalendarConnection {
  id: number
  account_label: string | null
  store_id: number | null
  status: string
  health: string
  last_synced_at: string | null
  can_write: boolean
}

export interface ConnectCalendarStatus {
  connection_id: number | null
  connected: boolean
  last_synced_at: string | null
  sync_token_at: string | null
  pending: number
  conflicts: number
  failed: number
  /** These are plan and grant facts, not a claim that Google pushes changes. */
  pull_enabled: boolean
  push_enabled: boolean
  incremental: boolean
}

export interface ConnectCalendarResponse {
  connection: ConnectCalendarConnection | null
  events: ConnectCalendarEvent[]
  status: ConnectCalendarStatus
  entitlement: ConnectEntitlement
}

export interface ConnectCalendarStatusResponse {
  connection: ConnectCalendarConnection | null
  status: ConnectCalendarStatus
  entitlement: ConnectEntitlement
}

export interface ConnectCalendarSyncResult {
  status: string
  pulled: number
  pushed: number
  conflicts: number
  failed: number
  message: string | null
  connection_id?: number
  last_synced_at?: string | null
  sync_token_at?: string | null
}

export interface ConnectCalendarEventPayload {
  connection_id?: number | null
  store_id?: number | null
  title?: string
  description?: string | null
  location?: string | null
  starts_at?: string
  ends_at?: string | null
  all_day?: boolean
  timezone?: string | null
}

export type ConnectCalendarConflictStrategy = 'keep_local' | 'use_remote'

/* ---------------------------------------------------------------- platform */

export interface PlatformConnectCounts {
  [providerKey: string]: {
    connections: number
    connected: number
    failing: number
  }
}

export interface PlatformConnectConnectionRow {
  provider_key: string
  source: ConnectSource | string
  tenant: string | null
  store: string | null
  account_label: string | null
  status: ConnectConnectionStatus | string
  health: ConnectHealthState | string
  error_message: string | null
  last_checked_at: string | null
}

export interface PlatformConnectProvider extends ConnectProvider {
  failing_connections: number
  platform_configured?: boolean
  launch_policy?: ConnectLaunchPolicyDecision
  supported_operations?: string[]
}

export interface PlatformConnectOverview {
  providers: PlatformConnectProvider[]
  counts: PlatformConnectCounts
  connections: PlatformConnectConnectionRow[]
  launch_policy: ConnectLaunchPolicySnapshot
  launch_policy_history: ConnectLaunchPolicyHistoryRow[]
}

export interface PlatformGuideDraftStep extends ConnectGuideStep {
  version: number
  status: 'draft' | 'published' | string
}

export interface PlatformConnectDetail extends PlatformConnectProvider {
  guide: ConnectGuide
  managed_by_platform: boolean
  platform_configured: boolean
  draft_steps: PlatformGuideDraftStep[]
  published_version: number | null
}

export interface PlatformGuideStepPayload {
  title: string
  title_ar?: string | null
  body: string
  body_ar?: string | null
  external_url?: string | null
  external_label?: string | null
  external_label_ar?: string | null
  requires_credential: boolean
  estimated_minutes?: number | null
}

export interface PlatformGuideLinkPayload {
  label: string
  label_ar?: string | null
  purpose: string
  purpose_ar?: string | null
  url: string
  locale?: 'en' | 'ar'
  verification?: 'verified' | 'unverified' | 'blocked'
  last_verified_at?: string | null
}

/* -------------------------------------------------------------- pricing */

export type ConnectPricingVerificationStatus = 'unknown' | 'unverified' | 'verified'

export interface ConnectPricingRule {
  id: number
  provider: string
  operation: string
  model: string | null
  unit: string
  currency: string
  unit_price: number | null
  effective_from: string | null
  effective_until: string | null
  source_url: string | null
  verification_status: ConnectPricingVerificationStatus
  version: number
  last_verified_at: string | null
  is_active: boolean
  notes: string | null
  metadata: Record<string, unknown> | null
  created_by?: { id: number; name: string } | null
  updated_by?: { id: number; name: string } | null
  created_at: string | null
  updated_at: string | null
}

export interface ConnectPricingRulesResponse {
  rules: ConnectPricingRule[]
  statuses: ConnectPricingVerificationStatus[]
}

export interface ConnectPricingRulePayload {
  provider: string
  operation: string
  model?: string | null
  unit: string
  currency?: string
  unit_price?: number | null
  effective_from?: string | null
  effective_until?: string | null
  source_url?: string | null
  verification_status?: ConnectPricingVerificationStatus
  version?: number
  last_verified_at?: string | null
  is_active?: boolean
  notes?: string | null
  metadata?: Record<string, unknown> | null
}
