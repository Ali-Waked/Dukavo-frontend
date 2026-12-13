import type { UserStatus } from './enums'

/* -------------------------------------------------------------------------
 * Identity catalogues
 * ---------------------------------------------------------------------- */

/** Where a detected or stored preference came from. */
export type PreferenceSource = 'ip' | 'device' | 'browser' | 'manual' | 'default' | 'existing'

/** A preference value plus its honest provenance. */
export interface SourcedValue<T = string> {
  value: T | null
  source: PreferenceSource
  confidence: number
}

/**
 * One country as the server's catalogue describes it.
 *
 * `iso2` is the stable identifier stored on the account; the dial code and
 * suggested currency are conveniences derived from it, never stored instead.
 */
export interface CountryOption {
  iso2: string
  name: string
  name_en: string
  name_ar: string
  native: string
  dial_code: string
  currency: string
  currencies: string[]
  flag: string
  cities_count: number
}

export interface CountryList {
  default: string | null
  /** Echoed search term; absent on legacy responses, safe to ignore. */
  query?: string
  countries: CountryOption[]
}

export interface CityList {
  country: CountryOption
  query: string
  /** City names are suggestions; the selector also accepts a typed value. */
  cities: string[]
  manual_entry: boolean
}

export interface TimezoneOption {
  value: string
  label: string
  region: string
  /** Current UTC offset, including daylight saving, e.g. `UTC+03:00`. */
  offset?: string
}

export interface TimezoneList {
  fallback: string
  timezones: TimezoneOption[]
}

/* -------------------------------------------------------------------------
 * Profile
 * ---------------------------------------------------------------------- */

export type ThemePreference = 'light' | 'dark' | 'system'

export interface ProfileLocation {
  country_code: string | null
  country: CountryOption | null
  city: string | null
  timezone: string | null
}

export interface ProfileDisplay {
  theme: ThemePreference
  date_format: string
  time_format: string
}

/** The per-field preferences block, with source and confidence for each value. */
export interface ProfilePreferences {
  country: SourcedValue
  country_meta: CountryOption | null
  city: SourcedValue
  timezone: SourcedValue
  locale: SourcedValue
  theme: SourcedValue
  currency: SourcedValue & { name: string; symbol: string; decimals: number }
  date_format: SourcedValue
  time_format: SourcedValue
  phone_country_code: SourcedValue
  initialized_at: string | null
}

export interface ProfileCompletion {
  percentage: number
  completed: string[]
  missing: string[]
}

export interface TwoFactorStatus {
  enabled: boolean
  pending: boolean
  confirmed_at: string | null
  recovery_codes_count: number
}

/**
 * The signed-in user's own account, as `ProfileResource` describes it.
 *
 * Deliberately narrower than a `SessionUser`: this is the person, not their
 * place in a workspace. `email` is read-only in the interface (the backend has
 * no endpoint to change it), and `avatar_url` is an absolute link the model
 * builds, so the SPA never guesses which disk or host backs it.
 */
export interface Profile {
  id: number
  name: string
  email: string
  bio: string | null
  phone: string | null
  phone_country_code: string | null
  phone_country: CountryOption | null
  phone_verified_at: string | null
  locale: string | null
  preferred_currency: string
  preferred_currency_name: string
  preferred_currency_name_en: string
  preferred_currency_name_ar: string
  preferred_currency_symbol: string
  preferred_currency_decimals: number
  status: UserStatus
  status_label: string
  avatar_url: string | null
  email_verified_at: string | null
  last_login_at: string | null
  password_changed_at: string | null
  created_at: string | null
  updated_at: string | null
  location: ProfileLocation
  display: ProfileDisplay
  preferences: ProfilePreferences
  two_factor: TwoFactorStatus
  profile_completion: ProfileCompletion
  preferences_initialized_at: string | null
}

/** Fields a user may change about their own identity. */
export interface UpdateProfilePayload {
  name?: string
  bio?: string | null
  phone?: string | null
  phone_country_code?: string | null
  country_code?: string | null
  city?: string | null
  timezone?: string | null
  locale?: string | null
  theme?: ThemePreference
  preferred_currency?: string
  date_format?: string
  time_format?: string
}

/* -------------------------------------------------------------------------
 * First-login onboarding
 * ---------------------------------------------------------------------- */

export interface DetectedPreferences {
  country: SourcedValue & { country: CountryOption | null }
  city: SourcedValue
  timezone: SourcedValue
  locale: SourcedValue
  theme: SourcedValue
  currency: SourcedValue & { name: string; symbol: string; decimals: number }
  date_format: SourcedValue
  time_format: SourcedValue
  phone_country_code: SourcedValue & { dial_code: string | null }
}

export interface OnboardingStatus {
  required: boolean
  completed_at: string | null
  detected: DetectedPreferences
}

export interface CompleteOnboardingPayload {
  name?: string
  bio?: string | null
  phone?: string | null
  phone_country_code?: string | null
  country_code?: string | null
  city?: string | null
  timezone?: string | null
  locale?: string
  theme?: ThemePreference
  preferred_currency?: string
  date_format?: string
  time_format?: string
}

/* -------------------------------------------------------------------------
 * Security
 * ---------------------------------------------------------------------- */

export interface TwoFactorSetup {
  secret: string
  provisioning_uri: string
  qr_svg: string
  issuer: string
  account: string
}

export interface TwoFactorConfirmResult {
  codes: string[]
  confirmed_at: string
  two_factor: TwoFactorStatus
}

export type SecurityEventStatus = 'success' | 'failure'

/** One immutable row in the account's own security history. */
export interface SecurityEvent {
  id: number
  event: string
  label: string
  category: string
  status: SecurityEventStatus
  status_label: string
  ip_address: string | null
  device: string | null
  country_code: string | null
  metadata: Record<string, unknown>
  created_at: string | null
}

/** One signed-in client, backed by a Sanctum personal access token. */
export interface ProfileSession {
  id: number | string
  name: string
  device: string
  browser: string
  platform: string
  device_type: string
  ip_address: string | null
  country_code: string | null
  country_name: string | null
  first_login_at: string | null
  last_used_at: string | null
  last_activity_at: string | null
  expires_at: string | null
  created_at: string | null
  is_current: boolean
}

/* -------------------------------------------------------------------------
 * Account overview
 * ---------------------------------------------------------------------- */

export interface AccountOverview {
  account: {
    member_since: string | null
    age_days: number
    status: UserStatus
    status_label: string
    type: 'platform' | 'merchant' | 'staff' | 'member'
    email_verified: boolean
    phone_verified: boolean
    two_factor_enabled: boolean
    password_changed_at: string | null
    last_login_at: string | null
  }
  profile: ProfileCompletion
  workspaces: {
    count: number
    stores_count: number
    items: Array<{
      id: number
      name: string
      slug: string
      roles: string[]
      is_owner: boolean
    }>
  }
  security: {
    active_sessions: number
    recent_events: number
    two_factor_enabled: boolean
  }
}

/* -------------------------------------------------------------------------
 * Notifications and workspace settings
 * ---------------------------------------------------------------------- */

/**
 * The notification catalogue, mirroring `User::NOTIFICATION_CHANNELS`.
 *
 * Security alerts are listed so the interface can show them as always-on
 * rather than pretending the category does not exist. The backend forces them
 * true even if a client sends false.
 */
export const NOTIFICATION_CHANNELS = {
  email: [
    'order_updates',
    'low_stock',
    'new_messages',
    'conversation_assignments',
    'delivery_failures',
    'approvals',
    'weekly_summary',
    'product_news',
    'team_activity',
    'security_alerts',
  ],
  push: [
    'order_updates',
    'low_stock',
    'new_messages',
    'conversation_assignments',
    'delivery_failures',
    'approvals',
    'weekly_summary',
    'product_news',
    'team_activity',
    'security_alerts',
  ],
  in_app: [
    'order_updates',
    'low_stock',
    'new_messages',
    'conversation_assignments',
    'delivery_failures',
    'approvals',
    'weekly_summary',
    'product_news',
    'team_activity',
    'security_alerts',
  ],
  whatsapp: [
    'order_updates',
    'low_stock',
    'new_messages',
    'conversation_assignments',
    'delivery_failures',
  ],
} as const

/** Categories a user may never turn off on channels that carry them. */
export const MANDATORY_NOTIFICATION_EVENTS = ['security_alerts'] as const

export type NotificationChannel = keyof typeof NOTIFICATION_CHANNELS
export type NotificationEvent = (typeof NOTIFICATION_CHANNELS)[NotificationChannel][number]
export type NotificationPreferences = Record<NotificationChannel, Record<string, boolean>>

/** The workspace fields a merchant may edit about their own tenant. */
export interface WorkspaceSettings {
  id: number
  name: string
  slug: string
  status: string
  status_label: string
  contact_email: string | null
  phone: string | null
  currency: string
  timezone: string
  locale: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** Editable subset of {@link WorkspaceSettings}. Slug and status are not offered. */
export interface UpdateWorkspaceSettingsPayload {
  name?: string
  contact_email?: string | null
  phone?: string | null
  timezone?: string
  locale?: string | null
}

export type AccountDeletionStatus =
  | 'requested'
  | 'pending'
  | 'processing'
  | 'completed'
  | 'cancelled'
  | 'blocked'
  | 'failed'

export interface AccountDeletionRequest {
  id: number
  status: AccountDeletionStatus
  status_label: string
  requested_at: string | null
  scheduled_for: string | null
  cancelled_at: string | null
  started_at: string | null
  completed_at: string | null
  failed_at: string | null
  failure_reason: string | null
  can_cancel: boolean
}

export interface AccountDeletionBlocker {
  code: string
  tenant_id?: number
  tenant_name?: string
}

export interface AccountDeletionEligibility {
  eligible: boolean
  blockers: AccountDeletionBlocker[]
  tenant_ownership: Array<{
    tenant_id: number
    tenant_name: string
    is_owner: boolean
    other_active_owners: number
  }>
  current_request: AccountDeletionRequest | null
  policy: {
    confirmation_phrase: string
    requires_password: boolean
    grace_period_days: number
    deletes_business_records: boolean
    anonymizes_personal_data: boolean
    revokes_sessions: boolean
  }
}

export interface AccountDeletionPayload {
  current_password: string
  confirmation: string
  reason?: string
}
