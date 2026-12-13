import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  AccountDeletionEligibility,
  AccountDeletionPayload,
  AccountDeletionRequest,
  AccountOverview,
  CityList,
  CompleteOnboardingPayload,
  CountryList,
  CountryOption,
  NotificationPreferences,
  OnboardingStatus,
  Profile,
  ProfileSession,
  SecurityEvent,
  TimezoneList,
  TwoFactorConfirmResult,
  TwoFactorSetup,
  TwoFactorStatus,
  UpdateProfilePayload,
} from '@/types/profile'

/**
 * The signed-in user's own account.
 *
 * Every call here acts on the caller (`/profile`, never `/users/{id}`), so the
 * service has no id parameters to pass and nothing to get wrong. Components
 * call these; nothing else touches `/profile/*`.
 */

const PATHS = {
  profile: '/profile',
  overview: '/profile/overview',
  avatar: '/profile/avatar',
  password: '/profile/password',
  sessions: '/profile/sessions',
  notifications: '/profile/notifications',
  onboarding: '/profile/onboarding',
  onboardingSkip: '/profile/onboarding/skip',
  countries: '/profile/locations/countries',
  timezones: '/profile/locations/timezones',
  securityActivity: '/profile/security/activity',
  twoFactor: '/profile/two-factor',
  twoFactorSetup: '/profile/two-factor/setup',
  twoFactorConfirm: '/profile/two-factor/confirm',
  twoFactorRecoveryCodes: '/profile/two-factor/recovery-codes',
} as const

export function fetchProfile(): Promise<Profile> {
  return api.get<Profile>(PATHS.profile)
}

/** Update the fields a user owns: identity, location and display preferences. */
export function updateProfile(payload: UpdateProfilePayload): Promise<Profile> {
  return api.patch<Profile>(PATHS.profile, payload)
}

/** The personal account summary — membership, completeness and security posture. */
export function fetchAccountOverview(): Promise<AccountOverview> {
  return api.get<AccountOverview>(PATHS.overview)
}

/**
 * Replace the avatar.
 *
 * The file is sent as multipart under the `avatar` field; axios sets the
 * boundary itself, so no content-type is forced here.
 */
export function uploadAvatar(file: File): Promise<Profile> {
  const body = new FormData()
  body.append('avatar', file)

  return api.post<Profile>(PATHS.avatar, body)
}

/** Remove the current avatar. A no-op when none is set. */
export function removeAvatar(): Promise<Profile> {
  return api.delete<Profile>(PATHS.avatar)
}

/**
 * Change the password. The backend proves the current password and signs every
 * other device out as a side effect, so callers should tell the user that.
 */
export function updatePassword(payload: {
  current_password: string
  password: string
  password_confirmation: string
}): Promise<void> {
  return api.put<void>(PATHS.password, payload)
}

/* -------------------------------------------------------------------------
 * First-login onboarding
 * ---------------------------------------------------------------------- */

export function fetchOnboardingStatus(): Promise<OnboardingStatus> {
  return api.get<OnboardingStatus>(PATHS.onboarding)
}

/** Confirm detected preferences. The backend re-detects to record provenance. */
export function completeOnboarding(payload: CompleteOnboardingPayload): Promise<Profile> {
  return api.post<Profile>(PATHS.onboarding, payload)
}

/** Dismiss the flow. It never returns; every field stays editable in Profile. */
export function skipOnboarding(): Promise<{ required: boolean; completed_at: string | null }> {
  return api.post<{ required: boolean; completed_at: string | null }>(PATHS.onboardingSkip)
}

/* -------------------------------------------------------------------------
 * Location catalogues
 * ---------------------------------------------------------------------- */

export function fetchCountries(): Promise<CountryList> {
  return api.get<CountryList>(PATHS.countries)
}

/**
 * Server-backed country search. The full list is still fetched once so a saved
 * ISO2 can always be resolved; this bounded query only refreshes the dropdown.
 */
export function searchCountries(query: string, limit = 50): Promise<CountryOption[]> {
  return api
    .get<CountryList>(PATHS.countries, { q: query, limit })
    .then((list) => list.countries)
}

export function fetchCities(
  country: string,
  query = '',
  limit = 30,
): Promise<CityList> {
  return api.get<CityList>(`${PATHS.countries}/${encodeURIComponent(country)}/cities`, {
    q: query || undefined,
    limit,
  })
}

export function fetchTimezones(): Promise<TimezoneList> {
  return api.get<TimezoneList>(PATHS.timezones)
}

/* -------------------------------------------------------------------------
 * Devices and security history
 * ---------------------------------------------------------------------- */

export function fetchSessions(): Promise<ProfileSession[]> {
  return api.get<ProfileSession[]>(PATHS.sessions)
}

/** Sign one other device out. The current session has no revoke affordance. */
export function revokeSession(id: number | string): Promise<void> {
  return api.delete<void>(`${PATHS.sessions}/${id}`)
}

/**
 * Sign every other device out. The backend keeps the caller's own token, so the
 * device in hand stays signed in.
 */
export function revokeOtherSessions(): Promise<void> {
  return api.delete<void>(PATHS.sessions)
}

export interface SecurityActivityParams {
  page?: number
  per_page?: number
  event?: string
  status?: string
}

/** The account's append-only security history, newest first. */
export function fetchSecurityActivity(
  params: SecurityActivityParams = {},
): Promise<Paginated<SecurityEvent>> {
  return api.list<SecurityEvent>(PATHS.securityActivity, {
    ...(params as Record<string, unknown>),
  })
}

/* -------------------------------------------------------------------------
 * Two-factor authentication
 * ---------------------------------------------------------------------- */

export function fetchTwoFactorStatus(): Promise<TwoFactorStatus> {
  return api.get<TwoFactorStatus>(PATHS.twoFactor)
}

/** Begin enrollment. The secret and QR are returned once and never again. */
export function startTwoFactorSetup(): Promise<TwoFactorSetup> {
  return api.post<TwoFactorSetup>(PATHS.twoFactorSetup)
}

/** Prove the authenticator works; recovery codes are shown exactly once here. */
export function confirmTwoFactor(code: string): Promise<TwoFactorConfirmResult> {
  return api.post<TwoFactorConfirmResult>(PATHS.twoFactorConfirm, { code })
}

export function regenerateRecoveryCodes(code: string): Promise<{
  codes: string[]
  recovery_codes_count: number
}> {
  return api.post(PATHS.twoFactorRecoveryCodes, { code })
}

/** Disable requires both the current password and a current factor. */
export function disableTwoFactor(payload: {
  password: string
  code?: string | null
  recovery_code?: string | null
}): Promise<{ two_factor: TwoFactorStatus }> {
  return api.delete(PATHS.twoFactor, { data: payload })
}

/* -------------------------------------------------------------------------
 * Notification preferences
 * ---------------------------------------------------------------------- */

/** The resolved switch set — stored values merged over the model's defaults. */
export function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  return api.get<NotificationPreferences>(PATHS.notifications)
}

export function updateNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  return api.put<NotificationPreferences>(PATHS.notifications, preferences)
}

/* -------------------------------------------------------------------------
 * Account deletion (self-service)
 * ---------------------------------------------------------------------- */

export function fetchAccountDeletionStatus(): Promise<AccountDeletionEligibility> {
  return api.get<AccountDeletionEligibility>('/profile/deletion')
}

export function requestAccountDeletion(payload: AccountDeletionPayload): Promise<{
  request: AccountDeletionRequest
  eligibility: AccountDeletionEligibility
}> {
  return api.post<{
    request: AccountDeletionRequest
    eligibility: AccountDeletionEligibility
  }>('/profile/deletion', payload)
}

export function cancelAccountDeletion(requestId: number): Promise<{
  request: AccountDeletionRequest
  eligibility: AccountDeletionEligibility
}> {
  return api.delete<{
    request: AccountDeletionRequest
    eligibility: AccountDeletionEligibility
  }>(`/profile/deletion/${requestId}`)
}
