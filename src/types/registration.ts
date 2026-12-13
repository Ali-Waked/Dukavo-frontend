import type { BillingInterval, TenantStatus } from './enums'

/**
 * Public merchant registration and invitation contracts.
 *
 * Prices and limits are intentionally absent from the request payloads: the
 * server resolves the plan from its own catalogue. The client may choose a
 * published plan slug and its own billing interval, nothing more.
 */

/** A plan as the public registration configuration exposes it. */
export interface RegistrationPlan {
  id: number
  name: string
  slug: string
  description?: string | null
  /** `null` means "not published yet", not "free". */
  price: number | null
  purchase_available: boolean
  billing_interval: BillingInterval
  billing_interval_label?: string
  currency: string
  features?: string[] | null
  limits?: Record<string, number | string | null> | null
  highlighted?: boolean
  active: boolean
  sort_order?: number
}

export interface RegistrationConfig {
  registration_enabled: boolean
  approval_required: boolean
  paid_checkout_available: boolean
  locales: string[]
  plans: RegistrationPlan[]
}

export interface RegistrationPayload {
  name: string
  email: string
  phone?: string | null
  password: string
  password_confirmation: string
  business_name: string
  store_name?: string | null
  country?: string | null
  timezone?: string | null
  locale?: string | null
  plan_slug?: string | null
  billing_interval?: BillingInterval | null
  terms: boolean
}

export interface TenantLifecycle {
  status: TenantStatus
  status_label: string
  is_active: boolean
  requires_email_verification: boolean
  requires_payment: boolean
  requires_admin_approval: boolean
  rejection_reason: string | null
}

export interface RegistrationSubscription {
  status: string
  status_label: string
  plan: string | null
  price: number
  currency: string
  billing_interval: string
  checkout_url: string | null
}

export interface RegistrationStatus {
  tenant: {
    id: number
    name: string
    slug: string
  }
  lifecycle: TenantLifecycle
  subscription: RegistrationSubscription | null
  status_path?: string
}

export interface RegistrationResult extends RegistrationStatus {
  status_path: string
  /** Present when the server issued an email verification code. */
  verification?: {
    required: boolean
    sent: boolean
    expires_in_seconds: number
    resend_after_seconds: number
    code_length: number
  }
}

export interface VerifyEmailResult {
  user: {
    id: number
    name: string
    email: string
    status: string
  }
  tenant: {
    id: number
    name: string
    slug: string
    status: TenantStatus
    is_active: boolean
  } | null
  lifecycle: TenantLifecycle
}

/** What the public invitation view exposes before acceptance. */
export interface InvitationPreview {
  tenant: {
    name: string
    slug: string
  }
  email: string
  role: string | null
  expires_at: string
}

export interface AcceptInvitationPayload {
  email: string
  name?: string | null
  password: string
  password_confirmation: string
}

export interface AcceptInvitationResult {
  user: {
    id: number
    name: string
    email: string
    status: string
  }
  tenant: {
    id: number
    name: string
    slug: string
    status: TenantStatus
  } | null
}

/** Resumable wizard payload. Every step is optional. */
export interface OnboardingProgress {
  current_step: number
  completed_steps: number[]
  skipped_steps: number[]
  data: Record<string, unknown>
  total_steps: number
  completed_count: number
  progress_percent: number
  is_complete: boolean
  completed_at: string | null
}

export interface OnboardingProgressPayload {
  current_step?: number
  completed_steps?: number[]
  skipped_steps?: number[]
  data?: Record<string, unknown>
  completed?: boolean
}
