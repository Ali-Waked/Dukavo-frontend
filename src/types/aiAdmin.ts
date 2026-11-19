/**
 * AI administration types — the platform AI dashboard and the merchant AI
 * settings surfaces.
 *
 * These mirror the resources the backend returns from the `ai/admin` and
 * `tenant/ai-settings` endpoints. A credential only ever appears here in its
 * masked form: the API never returns a plaintext key, so no type in this file
 * could even describe one.
 */

/* ------------------------------------------------------------------ enums */

export type AiCapabilityKey =
  | 'text_completion'
  | 'structured_output'
  | 'native_schema'
  | 'tool_calls'
  | 'image_input'
  | 'audio_transcription'

export type AiCredentialOwner = 'platform' | 'tenant'

export type AiHealthState = 'healthy' | 'degraded' | 'open'

export type AiErrorCategoryKey =
  | 'validation'
  | 'authentication'
  | 'rate_limit'
  | 'server_error'
  | 'timeout'
  | 'content_policy'
  | 'connection'
  | 'invalid_output'
  | 'unknown'

/** One provider attempt in the activity log. */
export type AiAttemptStatus = 'succeeded' | 'failed'

/* ------------------------------------------------------------- runtime state */

/**
 * The platform's AI serving posture.
 *
 * Deliberately richer than "on/off": an installation can be switched on but
 * have no provider, have a configured provider that has never been verified,
 * or be carrying traffic on a fallback while the primary is failing.
 */
export type AiRuntimeState =
  | 'disabled'
  | 'not_configured'
  | 'unverified'
  | 'operational'
  | 'degraded'
  | 'tenant_disabled'
  | 'tenant_not_entitled'

/** One provider's operational state, derived from evidence rather than key presence. */
export type AiProviderState =
  | 'active'
  | 'disabled'
  | 'not_configured'
  | 'not_verified'
  | 'connection_failed'
  | 'rate_limited'
  | 'configuration_error'
  | 'temporarily_unavailable'

/** The runtime facts about one provider. Never contains a credential. */
export interface AiProviderStatus {
  id: number
  key: string
  name: string
  driver: string
  enabled: boolean
  priority: number
  state: AiProviderState
  servable: boolean
  failed: boolean
  configured: boolean
  credential_source: string | null
  model: string | null
  last_checked_at: string | null
  last_check_status: string | null
  last_success_at: string | null
  last_error_code: string | null
  last_error_at: string | null
  cooldown_until: string | null
  last_latency_ms: number | null
  circuit_state: string | null
}

export interface AiPlatformStatus {
  state: AiRuntimeState
  ai_enabled: boolean
  feature_enabled: boolean
  serving: boolean
  needs_operator_action: boolean
  degraded_providers: boolean
  default_provider: { id: number; key: string; name: string; state: AiProviderState } | null
  counts: {
    providers: number
    enabled: number
    configured: number
    operational: number
    unverified: number
    failed: number
  }
  last_success_at: string | null
  last_checked_at: string | null
  last_failure: {
    provider: string
    provider_key: string
    code: string | null
    at: string | null
  } | null
  configuration_updated_at: string | null
  byok: { enabled: boolean }
  providers: AiProviderStatus[]
}

/** The workspace-facing posture. Deliberately omits platform provider detail. */
export interface TenantAiStatus {
  state: AiRuntimeState
  ai_enabled: boolean
  serving: boolean
  needs_operator_action: boolean
  degraded: boolean
  reason?: string | null
  source?: string | null
  effective?: Record<string, any>
  features: Array<{
    feature: string
    enabled: boolean
    platform_enabled: boolean
    tenant_enabled: boolean
  }>
  byok: { enabled: boolean }
  updated_at: string | null
}

/* ------------------------------------------------------------- credentials */

/** A credential row. `masked_key` shows the last characters only. */
export interface AiProviderCredential {
  id: number
  provider_id: number
  tenant_id: number | null
  owner: AiCredentialOwner
  masked_key: string
  base_url: string | null
  model: string | null
  last_checked_at: string | null
  last_check_status: string | null
  revoked_at: string | null
  created_at: string | null
  updated_at: string | null
}

/** A live reachability check. `reason` is set only when `ok` is false. */
export type AiConnectionTestReason =
  | 'not_configured'
  | 'unsupported'
  | 'connection'
  | 'timeout'
  | 'invalid_credentials'
  | 'forbidden'
  | 'endpoint_not_found'
  | 'rate_limited'
  | 'provider_error'
  | 'request_rejected'
  | 'model_not_configured'
  | 'model_unavailable'

/**
 * A connection check's verdict.
 *
 * `stage` says how far the check got: `credential` means `GET /models` failed,
 * `model` means the key worked but the configured model did not, and `complete`
 * means a minimal chat completion also succeeded. `error_code` is the
 * provider's machine code (for example `model_not_found`), never a raw body.
 */
export interface AiConnectionTestResult {
  ok: boolean
  status: number
  latency_ms: number
  reason?: AiConnectionTestReason
  error_code?: string | null
  stage?: 'credential' | 'model' | 'chat' | 'complete'
  credential_ok?: boolean
  chat_ok?: boolean
  models_count?: number
  model?: string | null
  checked_at?: string
}

/** Circuit health as the test endpoint reports it right after recording. */
export interface AiConnectionTestHealth {
  state: AiHealthState
  allows_calls: boolean
  cooldown_until: string | null
}

/** The test endpoint answers with the provider, the verdict and its health. */
export interface AiConnectionTestResponse {
  provider: { id: number; key: string; name: string }
  result: AiConnectionTestResult
  health: AiConnectionTestHealth | null
}

/* ---------------------------------------------------------------- providers */

/** What the provider's current serving setup resolves to. */
export interface AiProviderConfiguration {
  source: string | null
  model: string | null
}

/** Circuit-breaker state for a provider, as the engine sees it. */
export interface AiProviderHealth {
  state: AiHealthState
  allows_calls: boolean
  consecutive_failures: number
  failure_count: number
  opened_at: string | null
  cooldown_until: string | null
  last_error_code: string | null
  last_error_at: string | null
  last_success_at: string | null
  last_checked_at: string | null
  last_check_status: string | null
  last_latency_ms: number
}

export interface AiProvider {
  id: number
  key: string
  name: string
  driver: string
  enabled: boolean
  priority: number
  notes: string | null
  metadata: Record<string, unknown>
  configuration: AiProviderConfiguration
  platform_credential: AiProviderCredential | null
  models?: AiProviderModel[]
  models_count?: number
  routes_count?: number
  credentials_count?: number
  health: AiProviderHealth | null
  created_at: string | null
  updated_at: string | null
}

/** One driver the factory knows how to build. */
export interface AiProviderCatalogEntry {
  key: string
  driver: string
  name: string
  capabilities: AiCapabilityKey[]
  default_base_url: string
  default_path: string
  default_model: string
  environment_key: string
  notes: string
}

/** The catalogue endpoint marks which drivers already have a row. */
export interface AiRegisteredCatalogEntry extends AiProviderCatalogEntry {
  registered: boolean
}

/* ------------------------------------------------------------------- models */

export interface AiProviderModel {
  id: number
  provider_id: number
  key: string
  display_name: string
  capabilities: AiCapabilityKey[]
  is_active: boolean
  is_default: boolean
  input_price: number | null
  output_price: number | null
  context_window: number | null
  notes: string | null
  created_at: string | null
}

/** What one model refresh changed, without repeating the provider response. */
export interface AiModelDiscoverySummary {
  discovered: number
  created: number
  updated: number
  deactivated: number
  default_model: string | null
}

export interface AiModelDiscoveryResponse {
  summary: AiModelDiscoverySummary
  models: AiProviderModel[]
}

/* -------------------------------------------------------------------- tasks */

export interface AiTaskRoute {
  id: number
  task_id: number
  provider_id: number
  tenant_id: number | null
  provider: { id: number; key: string; name: string; enabled: boolean } | null
  model: string | null
  priority: number
  is_fallback: boolean
  max_output_tokens: number | null
  temperature: number | null
  timeout_seconds: number
  max_retries: number
}

/** A routed task and its platform policy. Limits of `0` mean "no explicit cap". */
export interface AiTask {
  id: number
  key: string
  label: string
  enabled: boolean
  daily_per_user: number
  daily_per_tenant: number
  monthly_per_tenant: number
  monthly_platform_requests: number
  max_output_tokens: number | null
  temperature: number | null
  timeout_seconds: number | null
  max_retries: number | null
  description: string | null
  routes?: AiTaskRoute[]
  prompt_templates_count?: number
  created_at: string | null
  updated_at: string | null
}

/* ------------------------------------------------------------------ prompts */

export interface AiPromptVersion {
  id: number
  template_id: number
  version: number
  locale: string
  system_prompt: string
  user_prompt: string | null
  variables: string[]
  change_note: string | null
  is_active: boolean
  created_by: { id: number; name: string } | null
  created_at: string | null
}

export interface AiPromptTemplate {
  id: number
  task_id: number
  task: { id: number; key: string; label: string } | null
  key: string
  name: string
  description: string | null
  active_version_id: number | null
  active_version: AiPromptVersion | null
  versions?: AiPromptVersion[]
  versions_count?: number
  created_at: string | null
  updated_at: string | null
}

/* ----------------------------------------------------------- activity logs */

/** One provider attempt. Metadata only — never prompts or answers. */
export interface AiActivityLog {
  id: number
  correlation_id: string | null
  tenant_id: number | null
  user_id: number | null
  task: string | null
  feature: string | null
  provider: string | null
  model: string | null
  status: AiAttemptStatus
  error_category: AiErrorCategoryKey | null
  http_status: number | null
  attempt: number
  fallback_attempts: number
  duration_ms: number
  input_tokens: number | null
  output_tokens: number | null
  cache_hit: boolean
  created_at: string | null
}

export interface AiErrorCategoryInfo {
  value: AiErrorCategoryKey
  may_fail_over: boolean
  may_retry: boolean
}

/* -------------------------------------------------------------------- usage */

export interface AiUsageTotals {
  requests: number
  failures: number
  tokens: number
  estimated_cost_usd: number
  fallback_requests: number
  cache_hits: number
  unique_tenants: number
}

export interface AiUsageByProvider {
  provider: string
  requests: number
  failures: number
  tokens: number
  estimated_cost_usd: number
}

export interface AiUsageByTask {
  task: string
  requests: number
  failures: number
  tokens: number
  estimated_cost_usd: number
}

export interface AiUsageDaily {
  date: string
  requests: number
  failures: number
  estimated_cost_usd: number
}

export interface AiUsageByTenant {
  tenant_id: number
  tenant_name: string
  requests: number
  tokens: number
  estimated_cost_usd: number
}

export interface AiFailureCategoryCount {
  error_category: AiErrorCategoryKey
  count: number
}

/* -------------------------------------------------------- platform payloads */

export interface AiAdminOverview {
  ai_enabled: boolean
  status: AiPlatformStatus
  byok: { enabled: boolean }
  counts: {
    providers: number
    providers_enabled: number
    tasks: number
    credentials: number
  }
  totals: AiUsageTotals
  providers: AiProvider[]
  unregistered_catalog: AiProviderCatalogEntry[]
}

/**
 * The runtime levers and the environment-owned posture.
 *
 * The master switch, BYOK and provider fallback are writable through
 * `updateAiAdminSettings`; transport limits, feature caps and pricing are
 * environment-owned and reported for context only.
 */
export interface AiAdminSettings {
  enabled: boolean
  editable: boolean
  managed_by: string
  byok: { enabled: boolean; editable: boolean }
  fallback: { enabled: boolean; editable: boolean }
  status: AiPlatformStatus
  transport: {
    connect_timeout: number
    timeout: number
    retry_times: number
    retry_base_ms: number
    retry_max_ms: number
    max_prompt_chars: number
    rate_per_minute: number
  }
  context: {
    max_chars: number
    max_fragment_chars: number
    max_records: number
  }
  usage: { retention_days: number }
  pricing: Record<string, { input: number; output: number }>
  features: Record<string, {
    enabled: boolean
    daily_per_user: number
    daily_per_tenant: number
    daily_tokens_per_user: number
    daily_tokens_per_tenant: number
    max_output_tokens: number
  }>
  legacy_chain: { provider: string; fallback_providers: string[] }
}

export interface AiAdminUsage {
  totals: AiUsageTotals
  by_provider: AiUsageByProvider[]
  by_task: AiUsageByTask[]
  daily: AiUsageDaily[]
  by_tenant: AiUsageByTenant[]
  failure_categories: AiFailureCategoryCount[]
}

/* --------------------------------------------------------- tenant payloads */

export interface TenantAiSettings {
  ai_enabled: boolean
  features: Array<{ feature: string; enabled: boolean; platform_enabled: boolean }>
  byok: { platform_enabled: boolean; opted_in: boolean }
}

export interface TenantAiUsage {
  today_requests: number
  today_tokens: number
  requests: number
  failures: number
  tokens: number
  estimated_cost_usd: number
  by_feature: Array<{ feature: string; requests: number; failures: number; tokens: number }>
  daily: Array<{ date: string; requests: number; failures: number }>
}

export interface TenantAiCredentialOverview {
  byok: { platform_enabled: boolean; opted_in: boolean }
  credentials: AiProviderCredential[]
  providers: Array<{ id: number; key: string; name: string; driver: string }>
}

/** The tenant's connection test answers with the provider it exercised. */
export interface TenantAiConnectionTest {
  provider: { id: number; key: string; name: string }
  result: AiConnectionTestResult
}
