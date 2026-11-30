import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type { TenantStatus } from '@/types/enums'

/**
 * Platform tenancy — available only to platform operators.
 *
 * These routes sit under `/api/v1/platform/*` and require the platform role;
 * the tenant-scoped routes that make up the rest of the application are
 * deliberately not reachable through this service.
 */

export interface PlatformTenant {
  id: number
  name: string
  slug: string
  status: TenantStatus
  status_label?: string
  is_pending?: boolean
  contact_email?: string | null
  phone?: string | null
  currency: string
  timezone: string
  locale?: string | null
  is_active: boolean
  requires_email_verification?: boolean
  requires_payment?: boolean
  requires_admin_approval?: boolean
  rejection_reason?: string | null
  approved_at?: string | null
  rejected_at?: string | null
  activated_at?: string | null
  subscription?: PlatformTenantSubscription | null
  onboarding?: PlatformTenantOnboarding | null
  stores_count?: number
  users_count?: number
  created_at?: string | null
  updated_at?: string | null
}

export interface PlatformTenantSubscription {
  id: number
  plan: string | null
  plan_slug: string | null
  status: string
  status_label: string
  price: number
  currency: string
  billing_interval: string
  trial_ends_at?: string | null
  current_period_end?: string | null
  checkout_url?: string | null
}

export interface PlatformTenantOnboarding {
  current_step: number
  completed_steps: number[]
  skipped_steps: number[]
  completed_at?: string | null
}

export interface PlatformTenantPayload {
  name: string
  slug?: string | null
  contact_email?: string | null
  phone?: string | null
  currency?: string
  timezone?: string
  locale?: string | null
  store_name?: string | null
  settings?: Record<string, unknown>
  plan_slug?: string | null
  billing_interval?: 'monthly' | 'yearly' | 'one_time' | null
  trial_days?: number
  send_invitation?: boolean
  /**
   * The owner is invited, never given an administrator-chosen password. The
   * absence of a `password` field here is deliberate and matches the server.
   */
  owner?: {
    name: string
    email: string
    phone?: string | null
    locale?: string | null
  }
}

/** One invitation as the platform console sees it. */
export interface PlatformInvitation {
  id: number
  email: string
  status: string
  status_label: string
  role: string | null
  is_owner: boolean
  expires_at?: string | null
  accepted_at?: string | null
  revoked_at?: string | null
  created_at?: string | null
}

export interface PlatformTenantMember {
  id: number
  name: string
  email: string
  roles: string[]
}

export function fetchTenants(
  params: {
    page?: number
    per_page?: number
    search?: string
    status?: TenantStatus | ''
  } = {},
): Promise<Paginated<PlatformTenant>> {
  return api.list<PlatformTenant>('/platform/tenants', { ...(params as Record<string, unknown>) })
}

export function fetchTenant(id: number): Promise<PlatformTenant> {
  return api.get<PlatformTenant>(`/platform/tenants/${id}`)
}

/** Advisory result from the tenant slug endpoint; the server still validates on write. */
export interface TenantSlugAvailability {
  slug: string
  available: boolean
}

/** Live slug check for the platform tenant form. */
export function checkTenantSlug(slug: string, ignore?: number): Promise<TenantSlugAvailability> {
  return api.get<TenantSlugAvailability>('/platform/tenants/slug-availability', { slug, ignore })
}

/**
 * Provision a tenant. The idempotency key is stable for one form attempt, so a
 * retry returns the first tenant instead of provisioning a duplicate workspace.
 */
export function createTenant(
  payload: PlatformTenantPayload,
  idempotencyKey: string,
): Promise<PlatformTenant> {
  return api.post<PlatformTenant>('/platform/tenants', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

export function updateTenant(id: number, payload: Partial<PlatformTenantPayload>): Promise<PlatformTenant> {
  return api.patch<PlatformTenant>(`/platform/tenants/${id}`, payload)
}

export function deleteTenant(id: number): Promise<void> {
  return api.delete<void>(`/platform/tenants/${id}`)
}

export function suspendTenant(id: number): Promise<PlatformTenant> {
  return api.post<PlatformTenant>(`/platform/tenants/${id}/suspend`)
}

export function activateTenant(id: number): Promise<PlatformTenant> {
  return api.post<PlatformTenant>(`/platform/tenants/${id}/activate`)
}

/** Approve a workspace that was waiting on a platform decision. */
export function approveTenant(id: number): Promise<PlatformTenant> {
  return api.post<PlatformTenant>(`/platform/tenants/${id}/approve`)
}

/** Reject a workspace and record the reason the applicant will read. */
export function rejectTenant(id: number, reason: string): Promise<PlatformTenant> {
  return api.post<PlatformTenant>(`/platform/tenants/${id}/reject`, { reason })
}

export function fetchTenantInvitations(id: number): Promise<PlatformInvitation[]> {
  return api.get<PlatformInvitation[]>(`/platform/tenants/${id}/invitations`)
}

export function resendTenantInvitation(
  tenantId: number,
  invitationId: number,
): Promise<PlatformInvitation> {
  return api.post<PlatformInvitation>(
    `/platform/tenants/${tenantId}/invitations/${invitationId}/resend`,
  )
}

export function revokeTenantInvitation(
  tenantId: number,
  invitationId: number,
): Promise<PlatformInvitation> {
  return api.delete<PlatformInvitation>(
    `/platform/tenants/${tenantId}/invitations/${invitationId}`,
  )
}

export function fetchTenantMembers(id: number): Promise<PlatformTenantMember[]> {
  return api.get<PlatformTenantMember[]>(`/platform/tenants/${id}/members`)
}

/** A counted metric from the platform overview. */
export interface PlatformMetric {
  total: number
  active?: number
  suspended?: number
  platform?: number
  /** Distinct users holding at least one tenant-scoped role. */
  members?: number
  /** Staff only — no workspace membership. */
  platform_only?: number
  /** Workspace members only — no platform role. */
  members_only?: number
  /** People who are both Dukavo staff and a workspace member. */
  both?: number
  pending?: number
  unresolved?: number
  subscribed?: number
  /** Rows created inside the selected window. */
  new?: number
  /** Rows created inside the preceding window of equal length. */
  previous_new?: number
}

/** Windows the overview understands. */
export type PlatformDashboardRangeKey = '7d' | '30d' | '90d' | '12m'

/** The resolved window, echoed back so the UI can label it honestly. */
export interface PlatformDashboardRange {
  key: PlatformDashboardRangeKey
  bucket: 'day' | 'month'
  from: string
  until: string
  previous_from: string
  previous_until: string
}

/** One time-series bucket; empty buckets arrive as zeroes, never omitted. */
export interface PlatformSeriesPoint {
  bucket: string
  tenants: number
  users: number
  contact_messages: number
  newsletter_subscribers: number
}

export interface PlatformStatusCount {
  value: string
  count: number
}

/** Plan configuration totals — never a subscriber count. */
export interface PlatformPlanConfig {
  total: number
  active: number
  highlighted: number
}

/** `GET /platform/dashboard` — real Dukavo-wide counts for one window. */
export interface PlatformDashboard {
  range: PlatformDashboardRange
  tenants: PlatformMetric
  users: PlatformMetric
  contact_messages: PlatformMetric
  newsletter_subscribers: PlatformMetric
  plans: PlatformPlanConfig
  series: PlatformSeriesPoint[]
  status: {
    tenants: PlatformStatusCount[]
    users: PlatformStatusCount[]
    contact_messages: PlatformStatusCount[]
    newsletter_subscribers: PlatformStatusCount[]
    user_accounts: PlatformStatusCount[]
  }
}

export function fetchPlatformDashboard(
  range: PlatformDashboardRangeKey = '30d',
): Promise<PlatformDashboard> {
  return api.get<PlatformDashboard>('/platform/dashboard', { range })
}

/* ------------------------------------------------------- executive overview */

/** Ranges accepted by the command-center endpoint (superset of the classic page). */
export type PlatformCommandRangeKey =
  | 'today'
  | '7d'
  | '30d'
  | '90d'
  | '12m'
  | 'this_month'
  | 'last_month'
  | 'custom'

/** The window echoed by the backend, including its resolved day count. */
export interface PlatformCommandRange {
  key: PlatformCommandRangeKey
  bucket: 'day' | 'month'
  from: string
  until: string
  previous_from: string
  previous_until: string
  days: number
}

/**
 * Every section resolves independently. `unauthorized` is a permission result,
 * `unavailable` means the query failed, and `ready` with `data: null` is never
 * emitted by the server — the UI still guards for it.
 */
export type PlatformCommandSectionState = 'ready' | 'unavailable' | 'unauthorized'

export interface PlatformCommandSection<T> {
  state: PlatformCommandSectionState
  data: T | null
  section?: string
}

/** A hint whose wording and interpolation values both come from the server. */
export interface PlatformCommandContext {
  key: string
  params?: Record<string, string | number>
}

export interface PlatformCommandKpi {
  key: string
  value: number
  new: number | null
  previous_new: number | null
  context: PlatformCommandContext | null
  to: string
}

export interface PlatformCommandGrowth {
  bucket: 'day' | 'month'
  series: PlatformSeriesPoint[]
  ai: Array<{ bucket: string; attempts: number; failures: number }>
}

export type PlatformHealthState =
  | 'operational'
  | 'degraded'
  | 'unavailable'
  | 'not_configured'
  | 'unknown'

export interface PlatformCommandHealthItem {
  key: string
  status: PlatformHealthState
  checked_at: string | null
  detail?: unknown
}

export interface PlatformCommandActivityItem {
  id: number
  action: string
  actor: string | null
  tenant: string | null
  subject_type: string | null
  subject_id: number | string | null
  created_at: string | null
}

export interface PlatformCommandRecentTenant {
  id: number
  name: string
  tenant_status: string
  subscription_status: string | null
  created_at: string | null
}

export interface PlatformCommandAttentionTenant {
  id: number
  name: string
  tenant_status: string
  subscription_status: string | null
  expires_at: string | null
  created_at: string | null
  warnings: string[]
}

export interface PlatformCommandTenants {
  recent: PlatformCommandRecentTenant[]
  attention: PlatformCommandAttentionTenant[]
  counts: {
    suspended: number
    expired: number | null
    expiring_soon: number | null
  }
}

export interface PlatformCommandAi {
  totals: {
    requests: number
    successful_requests: number
    failures: number
    tokens: number
    estimated_cost_usd: number
    unique_tenants: number
  }
  actions: {
    total: number
    pending_approval: number
    executed: number
    failed: number
    rejected: number
    expired: number
  }
  providers: {
    state: string
    serving: boolean
    needs_operator_action: boolean
    counts: Record<string, number>
    last_success_at: string | null
    last_checked_at: string | null
  }
  top_tasks: Array<{ task: string; attempts: number; failures: number }>
  warnings: Array<{ key: string; count: number; previous?: number }>
  window: { from: string; until: string }
}

export interface PlatformCommandIntegrations {
  checks: {
    total: number
    operational: number
    degraded: number
    unavailable: number
    not_configured: number
    unknown: number
  }
  connections: {
    total: number
    connected: number
    failing: number
    not_tested: number
  }
  payments: {
    total: number
    offered: number
    needs_attention: number
  }
}

export interface PlatformCommandAlert {
  key: string
  severity: 'critical' | 'high' | 'medium' | 'low'
  count: number
  to: string
}

export interface PlatformCommandAction {
  key: string
  to: string
}

export interface PlatformCommandCenter {
  meta: {
    generated_at: string
    timezone: string
    range: PlatformCommandRange
    comparison_available: boolean
  }
  sections: {
    kpis: PlatformCommandSection<PlatformCommandKpi[]>
    growth: PlatformCommandSection<PlatformCommandGrowth>
    health: PlatformCommandSection<PlatformCommandHealthItem[]>
    activity: PlatformCommandSection<{ items: PlatformCommandActivityItem[] }>
    tenants: PlatformCommandSection<PlatformCommandTenants>
    ai: PlatformCommandSection<PlatformCommandAi>
    integrations: PlatformCommandSection<PlatformCommandIntegrations>
    attention: PlatformCommandSection<PlatformCommandAlert[]>
    actions: PlatformCommandSection<PlatformCommandAction[]>
  }
}

/** `GET /platform/dashboard/command-center` — one request, isolated sections. */
export function fetchPlatformCommandCenter(
  params: {
    range: PlatformCommandRangeKey
    from?: string
    to?: string
  },
): Promise<PlatformCommandCenter> {
  return api.get<PlatformCommandCenter>(
    '/platform/dashboard/command-center',
    params as Record<string, unknown>,
  )
}