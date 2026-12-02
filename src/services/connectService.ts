import { api } from '@/lib/axiosClient'
import type {
  ConnectCalendarConflictStrategy,
  ConnectCalendarEvent,
  ConnectCalendarEventPayload,
  ConnectCalendarResponse,
  ConnectCalendarStatusResponse,
  ConnectCalendarSyncResult,
  ConnectCatalogue,
  ConnectConnection,
  ConnectConnectionPayload,
  ConnectHealth,
  ConnectProviderDetail,
  ConnectProviderPayload,
  ConnectResult,
  ConnectSetup,
  ConnectLaunchPolicyPayload,
  ConnectLaunchPolicyPreview,
  ConnectLaunchPolicySnapshot,
  ConnectUsageQuery,
  ConnectUsageSummary,
  ConnectQuotaQuery,
  ConnectQuotaSettingsPayload,
  ConnectQuotaSettingsResponse,
  ConnectQuotaSnapshot,
  PlatformConnectQuotaQuery,
  ConnectPricingRule,
  ConnectPricingRulePayload,
  ConnectPricingRulesResponse,
  MerchantConnectPolicyPayload,
  MerchantConnectPolicyStatus,
  PlatformConnectDetail,
  PlatformConnectOverview,
  PlatformGuideLinkPayload,
  PlatformGuideStepPayload,
  PlatformGuideDraftStep,
  ConnectOfficialLink,
} from '@/types/connect'

/**
 * Dukavo Connect.
 *
 * The merchant surface reads the marketplace, starts a connection through the
 * module that owns it, and manages what already exists. The platform surface
 * owns the setup guides and the official links.
 *
 * Nothing here sends a credential back to the browser: a write may include a
 * new secret, but every read returns field names and configured flags only.
 */

const TENANT = '/tenant/connect'
const PLATFORM = '/platform/connect'

/* ---------------------------------------------------------------- merchant */

export async function fetchConnectCatalogue(): Promise<ConnectCatalogue> {
  return api.get<ConnectCatalogue>(TENANT)
}

export async function fetchConnectHealth(): Promise<ConnectHealth> {
  return api.get<ConnectHealth>(`${TENANT}/health`)
}

export async function fetchConnectProvider(provider: string): Promise<ConnectProviderDetail> {
  return api.get<ConnectProviderDetail>(`${TENANT}/providers/${provider}`)
}

export async function connectProvider(
  provider: string,
  payload: ConnectProviderPayload,
): Promise<ConnectResult> {
  return api.post<ConnectResult>(`${TENANT}/providers/${provider}/connect`, payload)
}

export async function updateConnectConnection(
  provider: string,
  connection: number,
  payload: ConnectConnectionPayload,
): Promise<ConnectConnection> {
  return api.patch<ConnectConnection>(
    `${TENANT}/connections/${provider}/${connection}`,
    payload,
  )
}

export async function testConnectConnection(
  provider: string,
  connection: number,
): Promise<ConnectConnection> {
  return api.post<ConnectConnection>(
    `${TENANT}/connections/${provider}/${connection}/test`,
  )
}

export async function disconnectConnectConnection(
  provider: string,
  connection: number,
): Promise<void> {
  return api.delete<void>(`${TENANT}/connections/${provider}/${connection}`)
}

export async function dismissConnectSetup(): Promise<ConnectSetup> {
  return api.post<ConnectSetup>(`${TENANT}/setup/dismiss`)
}

export async function restoreConnectSetup(): Promise<ConnectSetup> {
  return api.post<ConnectSetup>(`${TENANT}/setup/restore`)
}

/**
 * Merchant Connect restrictions are store-scoped. `scope=tenant` addresses the
 * workspace default through the same store route, so the server still authorizes
 * the store and resolves the tenant from its own context.
 */
export async function fetchMerchantConnectPolicy(
  storeId: number,
  scope: 'store' | 'tenant' = 'store',
): Promise<MerchantConnectPolicyStatus> {
  return api.get<MerchantConnectPolicyStatus>(`${TENANT}/stores/${storeId}/policy`, { scope })
}

export async function updateMerchantConnectPolicy(
  storeId: number,
  payload: MerchantConnectPolicyPayload,
  scope: 'store' | 'tenant' = 'store',
): Promise<MerchantConnectPolicyStatus> {
  return api.patch<MerchantConnectPolicyStatus>(
    `${TENANT}/stores/${storeId}/policy`,
    payload,
    { params: { scope } },
  )
}

/* ------------------------------------------------------------------ usage */

/*
 * Usage is read-only. The workspace endpoint fixes the tenant from the request
 * context; the platform endpoint is the only one that may narrow by tenant.
 * No function here accepts a quantity, price or cost — those are server facts.
 */
export async function fetchTenantConnectUsage(
  query: ConnectUsageQuery = {},
): Promise<ConnectUsageSummary> {
  return api.get<ConnectUsageSummary>(`${TENANT}/usage`, { ...query })
}

export async function fetchPlatformConnectUsage(
  query: ConnectUsageQuery = {},
): Promise<ConnectUsageSummary> {
  return api.get<ConnectUsageSummary>(`${PLATFORM}/usage`, { ...query })
}

async function downloadConnectUsage(
  path: string,
  query: ConnectUsageQuery,
  suffix: string,
): Promise<{ blob: Blob; filename: string }> {
  const response = await api.raw.get<Blob>(path, {
    params: query,
    responseType: 'blob',
  })
  const disposition = response.headers['content-disposition'] as string | undefined
  const match = disposition?.match(/filename="?([^";]+)"?/)
  const filename = match?.[1] || `connect-usage-${suffix}.csv`

  return { blob: response.data, filename }
}

export function exportTenantConnectUsage(
  query: ConnectUsageQuery = {},
): Promise<{ blob: Blob; filename: string }> {
  return downloadConnectUsage(`${TENANT}/usage/export`, query, 'workspace')
}

export function exportPlatformConnectUsage(
  query: ConnectUsageQuery = {},
): Promise<{ blob: Blob; filename: string }> {
  return downloadConnectUsage(`${PLATFORM}/usage/export`, query, 'platform')
}

/* ------------------------------------------------------------------ quotas */

/*
 * Quotas are server-authoritative. The merchant read fixes the tenant from the
 * request context; only the platform read accepts a tenant id. No function here
 * accepts a cap, a price, a usage figure or a user id.
 */
export async function fetchTenantConnectQuotas(
  query: ConnectQuotaQuery = {},
): Promise<ConnectQuotaSnapshot> {
  return api.get<ConnectQuotaSnapshot>(`${TENANT}/quotas`, { ...query })
}

export async function fetchPlatformConnectQuotas(
  query: PlatformConnectQuotaQuery,
): Promise<ConnectQuotaSnapshot> {
  return api.get<ConnectQuotaSnapshot>(`${PLATFORM}/quotas`, { ...query })
}

export async function fetchPlatformConnectQuotaSettings(): Promise<ConnectQuotaSettingsResponse> {
  return api.get<ConnectQuotaSettingsResponse>(`${PLATFORM}/quota-settings`)
}

export async function updatePlatformConnectQuotaSettings(
  payload: ConnectQuotaSettingsPayload,
): Promise<ConnectQuotaSettingsResponse> {
  return api.put<ConnectQuotaSettingsResponse>(`${PLATFORM}/quota-settings`, payload)
}

/* ---------------------------------------------------------------- calendar */

/*
 * Google Calendar events and synchronization.
 *
 * Every read returns Dukavo's synchronized copy, not a live Google response.
 * A write is pushed immediately when possible and keeps a pending local row
 * when it is not, so a provider outage never loses the merchant's edit.
 */

const CALENDAR = `${TENANT}/providers/google_calendar`

export async function fetchCalendarEvents(
  connectionId?: number | null,
): Promise<ConnectCalendarResponse> {
  return api.get<ConnectCalendarResponse>(
    `${CALENDAR}/events`,
    connectionId ? { connection_id: connectionId } : undefined,
  )
}

export async function fetchCalendarStatus(
  connectionId?: number | null,
): Promise<ConnectCalendarStatusResponse> {
  return api.get<ConnectCalendarStatusResponse>(
    `${CALENDAR}/sync`,
    connectionId ? { connection_id: connectionId } : undefined,
  )
}

export async function syncCalendar(
  connectionId?: number | null,
): Promise<ConnectCalendarSyncResult> {
  return api.post<ConnectCalendarSyncResult>(`${CALENDAR}/sync`, {
    connection_id: connectionId ?? null,
  })
}

export async function createCalendarEvent(
  payload: ConnectCalendarEventPayload,
): Promise<{ event: ConnectCalendarEvent; status: ConnectCalendarStatusResponse['status'] }> {
  return api.post<{ event: ConnectCalendarEvent; status: ConnectCalendarStatusResponse['status'] }>(
    `${CALENDAR}/events`,
    payload,
  )
}

export async function updateCalendarEvent(
  event: number,
  payload: ConnectCalendarEventPayload,
): Promise<{ event: ConnectCalendarEvent; status: ConnectCalendarStatusResponse['status'] }> {
  return api.patch<{ event: ConnectCalendarEvent; status: ConnectCalendarStatusResponse['status'] }>(
    `${CALENDAR}/events/${event}`,
    payload,
  )
}

export async function deleteCalendarEvent(event: number): Promise<void> {
  return api.delete<void>(`${CALENDAR}/events/${event}`)
}

export async function resolveCalendarConflict(
  event: number,
  strategy: ConnectCalendarConflictStrategy,
): Promise<{ event: ConnectCalendarEvent; status: ConnectCalendarStatusResponse['status'] }> {
  return api.post<{ event: ConnectCalendarEvent; status: ConnectCalendarStatusResponse['status'] }>(
    `${CALENDAR}/events/${event}/resolve`,
    { strategy },
  )
}

/* ---------------------------------------------------------------- platform */

export async function fetchPlatformConnect(): Promise<PlatformConnectOverview> {
  return api.get<PlatformConnectOverview>(PLATFORM)
}

export async function previewPlatformConnectLaunchPolicy(
  payload: ConnectLaunchPolicyPayload,
): Promise<ConnectLaunchPolicyPreview> {
  return api.post<ConnectLaunchPolicyPreview>(`${PLATFORM}/launch-policy/preview`, payload)
}

export async function updatePlatformConnectLaunchPolicy(
  payload: ConnectLaunchPolicyPayload,
): Promise<{ launch_policy: ConnectLaunchPolicySnapshot }> {
  return api.put<{ launch_policy: ConnectLaunchPolicySnapshot }>(`${PLATFORM}/launch-policy`, payload)
}

export async function fetchPlatformConnectProvider(
  provider: string,
): Promise<PlatformConnectDetail> {
  return api.get<PlatformConnectDetail>(`${PLATFORM}/providers/${provider}`)
}

export async function savePlatformConnectGuide(
  provider: string,
  steps: PlatformGuideStepPayload[],
): Promise<{ version: number; steps: PlatformGuideDraftStep[] }> {
  return api.put<{ version: number; steps: PlatformGuideDraftStep[] }>(
    `${PLATFORM}/providers/${provider}/guide`,
    { steps },
  )
}

export async function publishPlatformConnectGuide(
  provider: string,
): Promise<{ version: number; steps: PlatformGuideDraftStep[] }> {
  return api.post<{ version: number; steps: PlatformGuideDraftStep[] }>(
    `${PLATFORM}/providers/${provider}/guide/publish`,
  )
}

export async function savePlatformConnectLinks(
  provider: string,
  links: PlatformGuideLinkPayload[],
): Promise<{ links: ConnectOfficialLink[] }> {
  return api.put<{ links: ConnectOfficialLink[] }>(
    `${PLATFORM}/providers/${provider}/links`,
    { links },
  )
}

export async function fetchPlatformConnectPricingRules(params: {
  provider?: string
  operation?: string
  verification_status?: string
  active?: boolean
} = {}): Promise<ConnectPricingRulesResponse> {
  return api.get<ConnectPricingRulesResponse>(`${PLATFORM}/pricing-rules`, params)
}

export async function createPlatformConnectPricingRule(
  payload: ConnectPricingRulePayload,
): Promise<{ rule: ConnectPricingRule }> {
  return api.post<{ rule: ConnectPricingRule }>(`${PLATFORM}/pricing-rules`, payload)
}

export async function updatePlatformConnectPricingRule(
  id: number,
  payload: Partial<ConnectPricingRulePayload>,
): Promise<{ rule: ConnectPricingRule }> {
  return api.patch<{ rule: ConnectPricingRule }>(`${PLATFORM}/pricing-rules/${id}`, payload)
}

export async function deletePlatformConnectPricingRule(id: number): Promise<void> {
  return api.delete<void>(`${PLATFORM}/pricing-rules/${id}`)
}
