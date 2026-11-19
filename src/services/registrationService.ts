import { api, ensureCsrfToken } from '@/lib/axiosClient'
import type { CountryList } from '@/types/profile'
import type {
  AcceptInvitationPayload,
  AcceptInvitationResult,
  InvitationPreview,
  OnboardingProgress,
  OnboardingProgressPayload,
  RegistrationConfig,
  RegistrationPayload,
  RegistrationResult,
  RegistrationStatus,
  VerifyEmailResult,
} from '@/types/registration'

/**
 * Public merchant registration, invitation acceptance and setup progress.
 *
 * These are the only calls in the application that run without a session.
 * Nothing here may assume the visitor is signed in, and nothing may invent a
 * price, a plan or an activation state: the server is the sole authority on
 * every one of them.
 */

const PUBLIC = '/public'

/** The signed pair Laravel appends to a temporary URL. */
export interface SignedQuery {
  expires: string
  signature: string
}

/**
 * Pull `expires` and `signature` out of a signed URL returned by the API.
 *
 * The backend hands the client either a frontend path or an API path; both
 * carry the same query string. Returning `null` rather than a half-signed pair
 * keeps a malformed link from being sent at all.
 */
export function parseSignedQuery(url: string): SignedQuery | null {
  const queryStart = url.indexOf('?')
  if (queryStart === -1) return null

  const params = new URLSearchParams(url.slice(queryStart + 1))
  const expires = params.get('expires')
  const signature = params.get('signature')

  return expires && signature ? { expires, signature } : null
}

export function fetchRegistrationConfig(): Promise<RegistrationConfig> {
  return api.get<RegistrationConfig>(`${PUBLIC}/registration/config`)
}

/** The server-owned country list for the public registration form. */
export function fetchRegistrationCountries(): Promise<CountryList> {
  return api.get<CountryList>(`${PUBLIC}/registration/countries`)
}

/**
 * Submit a registration.
 *
 * The idempotency key is supplied by the caller and must stay stable across
 * retries of the same form attempt. A duplicate submission returns the
 * workspace created by the first one instead of provisioning a second.
 */
export async function registerTenant(
  payload: RegistrationPayload,
  idempotencyKey: string,
): Promise<RegistrationResult> {
  await ensureCsrfToken()

  return api.post<RegistrationResult>(`${PUBLIC}/registration`, payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

export async function verifyRegistrationEmail(
  userId: number | string,
  signed: SignedQuery,
): Promise<VerifyEmailResult> {
  return api.get<VerifyEmailResult>(
    `${PUBLIC}/registration/verify/${encodeURIComponent(String(userId))}`,
    { expires: signed.expires, signature: signed.signature },
  )
}

export function fetchRegistrationStatus(
  tenantId: number | string,
  signed: SignedQuery,
): Promise<RegistrationStatus> {
  return api.get<RegistrationStatus>(
    `${PUBLIC}/registration/status/${encodeURIComponent(String(tenantId))}`,
    { expires: signed.expires, signature: signed.signature },
  )
}

export function fetchInvitation(token: string): Promise<InvitationPreview> {
  return api.get<InvitationPreview>(
    `${PUBLIC}/invitations/${encodeURIComponent(token)}`,
  )
}

export async function acceptInvitation(
  token: string,
  payload: AcceptInvitationPayload,
): Promise<AcceptInvitationResult> {
  await ensureCsrfToken()

  return api.post<AcceptInvitationResult>(
    `${PUBLIC}/invitations/${encodeURIComponent(token)}/accept`,
    payload,
  )
}

export function fetchOnboardingProgress(): Promise<OnboardingProgress> {
  return api.get<OnboardingProgress>('/tenant/onboarding/progress')
}

export function saveOnboardingProgress(
  payload: OnboardingProgressPayload,
): Promise<OnboardingProgress> {
  return api.patch<OnboardingProgress>('/tenant/onboarding/progress', payload)
}

/**
 * A key that is stable for one form attempt and different for the next.
 *
 * Kept in the component rather than the service: only the form knows when the
 * user has genuinely started a new attempt instead of retrying a failed one.
 */
export function newRegistrationKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `registration-${crypto.randomUUID()}`
  }

  return `registration-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}
