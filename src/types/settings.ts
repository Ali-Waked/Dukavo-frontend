/**
 * Platform configuration types, mirroring the settings API.
 *
 * A definition is returned with every read so the form can render the right
 * control, show where the effective value came from and refuse to edit what
 * the deployment environment owns. The API never sends a secret value: only
 * `configured` and the last-four `secret_hint`.
 */

export type ConfigurationType =
  | 'string'
  | 'text'
  | 'boolean'
  | 'integer'
  | 'decimal'
  | 'email'
  | 'url'
  | 'secret'
  | 'select'
  | 'multi_select'

export type ConfigurationSource = 'database' | 'environment' | 'default'

export type ConfigurationValue = string | number | boolean | string[] | null

export interface PlatformSetting {
  key: string
  /** Key without its category prefix; the field name the form submits. */
  field: string
  category: string
  /** Optional grouping label; the backend emits null for definitions without one. */
  group: string | null
  type: ConfigurationType
  label: string
  label_ar: string
  description: string
  description_ar: string
  value: ConfigurationValue
  source: ConfigurationSource
  source_label: string
  configured: boolean
  editable: boolean
  is_secret: boolean
  secret_hint: string | null
  requires_restart: boolean
  options: string[]
  min: number | null
  max: number | null
  max_length: number | null
  default: ConfigurationValue
  env_key: string | null
}

export interface SettingsCategorySummary {
  category: string
  label: string
  label_ar: string
  holds_secrets: boolean
  settings: PlatformSetting[]
}

export interface SettingsPermissions {
  view: boolean
  update: boolean
  secrets: boolean
  test: boolean
  /** Manage grant for the security and maintenance sections. */
  security: boolean
  /** Read-only grant for the security and maintenance sections. */
  security_view: boolean
  /** Manage grant for platform availability flags. */
  features: boolean
  /** Read-only grant for platform availability flags. */
  features_view: boolean
}

export interface SettingsCatalogue {
  categories: SettingsCategorySummary[]
  permissions: SettingsPermissions
}

export interface SettingsSection {
  category: SettingsCategorySummary
  permissions: SettingsPermissions
}

export interface PlatformFeatureFlag {
  key: string
  label: string
  label_ar: string
  description: string
  description_ar: string
  group: string
  enabled: boolean
  default: boolean
  source: ConfigurationSource
}

export interface PlatformSystemSummary {
  environment: string
  debug: boolean
  php_version: string
  laravel_version: string
  timezone: string
  locale: string
  database: string
  cache: string
  queue: string
  session: string
  mailer: string
  filesystem: string
  maintenance: {
    enabled: boolean
    message: string
    retry_after_seconds: number
  }
  configuration: {
    categories: number
    definitions: number
    overrides: number
    secret_overrides: number
  }
}

export type IntegrationHealthState =
  | 'connected'
  | 'disconnected'
  | 'invalid_credentials'
  | 'rate_limited'
  | 'service_unavailable'
  | 'configuration_required'
  | 'not_tested'
  | 'disabled'

export interface IntegrationHealth {
  key: string
  label: string
  label_ar: string
  flag: string | null
  state: IntegrationHealthState
  state_label: string
  tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info'
  summary: string | null
  metadata: Record<string, unknown> | null
  checked_at: string | null
  failed_at: string | null
}

/**
 * The outcome of a live Firebase test.
 *
 * `sent` is only true when FCM accepted a real message; without a target the
 * action degrades to a credential verification and reports `target: 'none'`.
 */
export interface FirebaseTestResult {
  sent: boolean
  target: 'none' | 'device' | 'token'
  integration: IntegrationHealth
}

export interface SettingsHistoryEntry {
  id: number
  action: string
  action_label: string
  key: string | null
  category: string | null
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  actor: { id: number; name: string; email: string } | null
  created_at: string | null
}

/**
 * Operational facts behind the Authentication & Security settings.
 *
 * The editable values come from the Security section itself; this payload adds
 * what a generic form cannot show: the exact Google callback to register, which
 * credentials exist, and which email providers can deliver verification mail.
 * No secret is present.
 */
export interface AuthenticationOverview {
  google: {
    enabled: boolean
    client_id: string | null
    client_id_configured: boolean
    client_secret_configured: boolean
    android_client_id_configured: boolean
    ios_client_id_configured: boolean
    redirect_uri: string
    web_origin: string
  }
  email_verification: {
    required: boolean
    length: number
    ttl_minutes: number
    resend_cooldown_seconds: number
    max_attempts: number
  }
  email_providers: Array<{
    id: number
    name: string
    driver: string
    is_default: boolean
    configured: boolean
    health: string | null
    from_name: string | null
    from_address: string | null
    last_success_at: string | null
    last_error: string | null
  }>
}

export interface AuthenticationTestResult {
  configured: boolean
  reachable: boolean | null
  credentials_accepted: boolean | null
  message: string
}
