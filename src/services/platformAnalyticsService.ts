import { api } from '@/lib/axiosClient'
import type {
  AnalyticsArchive,
  AnalyticsArchiveList,
  AnalyticsControl,
  AnalyticsControlSettings,
  AnalyticsControlUpdate,
  AnalyticsDataOverview,
  AnalyticsOperation,
  AnalyticsOperationDetail,
  AnalyticsOperationList,
  AnalyticsOperationQueued,
  AnalyticsOperationRequest,
  AnalyticsProviderSyncResult,
  AnalyticsProviderUpdate,
  AnalyticsReportKind,
  AnalyticsReportMap,
  AnalyticsReportParams,
  AnalyticsResetRequest,
  AnalyticsRetentionUpdate,
  AnalyticsStateSlug,
} from '@/types/platformAnalytics'

/**
 * Platform analytics console API.
 *
 * Reports use `analytics.view`; every control and data endpoint is additionally
 * enforced with `analytics.manage` on the server. The frontend permission gate
 * is only a navigation affordance. External providers are configuration only —
 * no provider metric is imported into these first-party aggregates.
 */

const REPORT_ENDPOINTS: Record<AnalyticsReportKind, string> = {
  overview: '/platform/analytics/reports/overview',
  website: '/platform/analytics/reports/website',
  sources: '/platform/analytics/reports/sources',
  campaigns: '/platform/analytics/reports/campaigns',
  funnel: '/platform/analytics/reports/funnel',
  growth: '/platform/analytics/reports/growth',
  product: '/platform/analytics/reports/product',
  ai: '/platform/analytics/reports/ai',
  mobile: '/platform/analytics/reports/mobile',
}

export const ANALYTICS_RANGES = ['today', '7d', '30d', '90d', 'custom'] as const

/** Accepted date ranges; custom requires both ISO dates. */
export function analyticsQuery(params: AnalyticsReportParams): Record<string, unknown> {
  if (params.range === 'custom') {
    return { range: 'custom', from: params.from, to: params.to }
  }
  return { range: params.range }
}

export function fetchAnalyticsReport<K extends AnalyticsReportKind>(
  kind: K,
  params: AnalyticsReportParams,
): Promise<AnalyticsReportMap[K]> {
  return api.get<AnalyticsReportMap[K]>(REPORT_ENDPOINTS[kind], analyticsQuery(params) as Record<string, unknown>)
}

/* ------------------------------------------------------------------ control */

export function fetchAnalyticsControlSettings(): Promise<AnalyticsControlSettings> {
  return api.get<AnalyticsControlSettings>('/platform/analytics/control/settings')
}

export function updateAnalyticsState(state: AnalyticsStateSlug): Promise<AnalyticsControlUpdate<AnalyticsControl>> {
  return api.patch<AnalyticsControlUpdate<AnalyticsControl>>('/platform/analytics/control/state', { state })
}

export function updateAnalyticsFeatures(features: Record<string, boolean>): Promise<AnalyticsControlUpdate<AnalyticsControl>> {
  return api.patch<AnalyticsControlUpdate<AnalyticsControl>>('/platform/analytics/control/features', { features })
}

export interface AnalyticsTrackingUpdate {
  require_consent?: boolean
  exclude_internal?: boolean
  internal_header?: string | null
  reporting_timezone?: string
}

export function updateAnalyticsTracking(payload: AnalyticsTrackingUpdate): Promise<AnalyticsControlUpdate<AnalyticsControl>> {
  return api.patch<AnalyticsControlUpdate<AnalyticsControl>>('/platform/analytics/control/tracking', payload)
}

export function updateAnalyticsRetention(days: Record<string, number>): Promise<AnalyticsRetentionUpdate> {
  return api.patch<AnalyticsRetentionUpdate>('/platform/analytics/control/retention', { days })
}

export function updateAnalyticsProvider(
  provider: string,
  payload: { enabled: boolean; config: Record<string, string> },
): Promise<AnalyticsProviderUpdate> {
  return api.patch<AnalyticsProviderUpdate>(
    `/platform/analytics/control/providers/${encodeURIComponent(provider)}`,
    payload,
  )
}

export function syncAnalyticsProvider(provider: string): Promise<AnalyticsProviderSyncResult> {
  return api.post<AnalyticsProviderSyncResult>(
    `/platform/analytics/control/providers/${encodeURIComponent(provider)}/sync`,
  )
}

/* --------------------------------------------------------------------- data */

export function fetchAnalyticsData(): Promise<AnalyticsDataOverview> {
  return api.get<AnalyticsDataOverview>('/platform/analytics/data')
}

function requestOperation(path: string, payload: AnalyticsOperationRequest | AnalyticsResetRequest): Promise<AnalyticsOperationQueued> {
  return api.post<AnalyticsOperationQueued>(`/platform/analytics/data/${path}`, payload)
}

export function requestAnalyticsCleanup(payload: AnalyticsOperationRequest): Promise<AnalyticsOperationQueued> {
  return requestOperation('cleanup', payload)
}

export function requestAnalyticsExport(payload: AnalyticsOperationRequest): Promise<AnalyticsOperationQueued> {
  return requestOperation('export', payload)
}

export function requestAnalyticsArchive(payload: AnalyticsOperationRequest): Promise<AnalyticsOperationQueued> {
  return requestOperation('archive', payload)
}

export function requestAnalyticsReset(payload: AnalyticsResetRequest): Promise<AnalyticsOperationQueued> {
  return requestOperation('reset', payload)
}

export function fetchAnalyticsOperations(): Promise<AnalyticsOperationList> {
  return api.get<AnalyticsOperationList>('/platform/analytics/data/operations')
}

export function fetchAnalyticsOperation(id: string): Promise<AnalyticsOperationDetail> {
  return api.get<AnalyticsOperationDetail>(`/platform/analytics/data/operations/${encodeURIComponent(id)}`)
}

export function fetchAnalyticsArchives(): Promise<AnalyticsArchiveList> {
  return api.get<AnalyticsArchiveList>('/platform/analytics/data/archives')
}

/**
 * The archive resource returns a path that already includes `/api/v1`, while
 * the shared axios instance owns that prefix in its baseURL. Strip only that
 * prefix so the authenticated raw response is still a blob download.
 */
export function archiveRelativePath(downloadPath: string): string {
  const relative = downloadPath.replace(/^\/api\/v1/, '')
  return relative.startsWith('/') ? relative : `/${relative}`
}

export async function downloadAnalyticsArchive(
  archive: AnalyticsArchive,
): Promise<{ blob: Blob; filename: string }> {
  const response = await api.raw.get<Blob>(archiveRelativePath(archive.download_path), {
    responseType: 'blob',
  })
  const filename = archive.download_path.split('/').filter(Boolean).pop() || 'analytics-archive'
  return { blob: response.data, filename }
}
