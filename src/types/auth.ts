import type { UserStatus } from './enums'

/** The tenant a request is scoped to, as reported by the boot endpoint. */
export interface ActiveTenant {
  id: number
  name: string
  slug: string
  status?: 'active' | 'suspended'
  is_active?: boolean
  currency: string
  timezone: string
  locale: string | null
}

/** A tenant the signed-in user may switch into. */
export interface TenantMembership {
  id: number
  name: string
  slug: string
  status: string
  status_label?: string
  contact_email?: string | null
  phone?: string | null
  currency: string
  timezone: string
  locale: string | null
  is_active?: boolean
  created_at?: string | null
}

/**
 * Roles and permissions held in one tenant. `me` returns this per tenant so a
 * tenant switch never needs a second round trip.
 */
export interface TenantRoles {
  tenant_id: number
  slug: string
  roles: string[]
  permissions: string[]
}

/** The signed-in user as the boot endpoint describes them. */
export interface SessionUser {
  id: number
  name: string
  email: string
  phone?: string | null
  bio?: string | null
  locale?: string | null
  timezone?: string | null
  theme?: 'light' | 'dark' | 'system'
  date_format?: string
  time_format?: string
  preferences_initialized_at?: string | null
  two_factor_enabled?: boolean
  preferred_currency?: string
  preferred_currency_name?: string
  preferred_currency_name_en?: string
  preferred_currency_name_ar?: string
  preferred_currency_symbol?: string
  preferred_currency_decimals?: number
  status: UserStatus
  is_platform_user: boolean
  is_super_admin: boolean
  avatar_url?: string | null
  email_verified_at?: string | null
  last_login_at?: string | null
}

/**
 * Effective subscription state for the active workspace.
 *
 * Computed by the backend from the resolved tenant, never from a client-supplied
 * plan claim. `null` when the context is platform-level or no tenant is active.
 */
export interface SessionEntitlements {
  status: string | null
  plan_slug: string | null
  is_unlimited: boolean
  effective_expires_at: string | null
  grants_access: boolean
  is_paused: boolean
  features: { granted: string[]; restricted: string[] }
  limits: Record<string, unknown>
  plan_limits: Record<string, unknown>
}

/** `GET /api/v1/me` — everything the SPA needs to boot. */
export interface Session {
  user: SessionUser
  active_tenant: ActiveTenant | null
  tenants: TenantMembership[]
  roles: TenantRoles[]
  permissions: string[]
  permission_catalogue: Record<string, string[]>
  entitlements: SessionEntitlements | null
}

/**
 * The second-factor step of a sign-in.
 *
 * A protected account receives this instead of a token: the challenge is
 * short-lived, single-use and rate-limited, and only the code exchange mints a
 * real session.
 */
export interface TwoFactorChallenge {
  two_factor_required: true
  challenge_token: string
  expires_at: string
  methods: Array<'totp' | 'recovery_code'>
}

/** `POST /api/v1/auth/login` — the credential exchange. */
export interface LoginResponse {
  user: { id: number; name: string; email: string; locale?: string | null } | null
  token: string | null
  token_type: string
  device?: string
  is_new_device?: boolean
  two_factor?: boolean
  two_factor_required?: boolean
  challenge_token?: string
  expires_at?: string
  methods?: Array<'totp' | 'recovery_code'>
}

export interface LoginPayload {
  email: string
  password: string
}

/**
 * Public authentication capabilities, as `/auth/options` describes them.
 *
 * Only public values appear here: the provider switch, the OAuth client ID a
 * browser needs, and verification policy. The client secret never leaves the
 * server.
 */
export interface AuthOptions {
  google: {
    enabled: boolean
    web_enabled: boolean
    client_id: string | null
    android_client_id?: string | null
    ios_client_id?: string | null
    redirect_uri: string
  }
  email_verification: {
    required: boolean
    length: number
    ttl_minutes: number
    resend_cooldown_seconds: number
    max_attempts: number
  }
}

export interface EmailVerificationResult {
  already_verified: boolean
  user: {
    id: number
    name: string
    email: string
    status: string
    email_verified_at: string | null
  }
  tenant: { id: number; name: string; slug: string } | null
  lifecycle: Record<string, unknown> | null
}

export interface TwoFactorChallengePayload {
  challenge_token: string
  code?: string
  recovery_code?: string
}

/** `POST /api/v1/onboarding/tenant` — the account's first workspace. */
export interface ProvisionTenantPayload {
  name: string
  store_name?: string
}

/** The tenant resource onboarding returns once the workspace exists. */
export interface ProvisionedTenant {
  id: number
  name: string
  slug: string
  currency?: string
  timezone?: string
  locale?: string | null
}
