/**
 * Platform analytics console contract.
 *
 * Reports expose aggregates only. They remain readable while collection is
 * paused or disabled; `analytics_state` / `state` and `read_only` tell the UI
 * that the numbers are historical. External provider configuration is never a
 * source of first-party metrics.
 */

export type AnalyticsRange = 'today' | '7d' | '30d' | '90d' | 'custom'

export type AnalyticsStateSlug = 'enabled' | 'paused' | 'disabled'

export type AnalyticsOperationType =
  | 'cleanup'
  | 'export'
  | 'archive'
  | 'reset'
  | string

export type AnalyticsOperationStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | string

export interface AnalyticsReportParams {
  range: AnalyticsRange
  from?: string
  to?: string
}

export interface AnalyticsWindow {
  from: string
  until: string
}

export interface AnalyticsNamedRow {
  path?: string
  device?: string
  country?: string
  browser?: string
  feature?: string
  count: number
}

export interface OverviewReport {
  window: AnalyticsWindow
  analytics_state: AnalyticsStateSlug
  read_only: boolean
  website: {
    page_views: number
    unique_visitors: number
    sessions: number
  }
  conversion: {
    completion_rate: number
    registration_completed: number
  }
  growth: {
    tenants_created: number
    users_registered: number
    stores_created: number
    gmv_by_currency: Record<string, number>
  }
  mobile: {
    installations: number
    download_clicks: number
  }
  definitions: Record<string, string>
}

export interface WebsiteReport {
  window: AnalyticsWindow
  state: AnalyticsStateSlug
  totals: {
    page_views: number
    unique_visitors: number
    sessions: number
    bounce_rate: number
    average_engagement_seconds: number
  }
  series: Array<{ date: string; page_views: number }>
  top_pages: AnalyticsNamedRow[]
  devices: AnalyticsNamedRow[]
  countries: AnalyticsNamedRow[]
  browsers: AnalyticsNamedRow[]
  definitions: Record<string, string>
  external_providers: Array<Record<string, unknown>>
}

export interface SourceRow {
  source: string
  sessions: number
  visitors: number
  mediums: Record<string, number>
}

export interface SourcesReport {
  window: AnalyticsWindow
  sources: SourceRow[]
  definition: string
}

export interface CampaignRow {
  campaign: string
  sessions: number
  visitors: number
  registrations: number
  conversion_rate: number
}

export interface CampaignsReport {
  window: AnalyticsWindow
  campaigns: CampaignRow[]
  definition: string
}

export interface FunnelStep {
  key: string
  label: string
  visitors: number
  events: number
  conversion_from_entry: number
  drop_off_from_previous: number
  average_time_from_previous_minutes: number | null
}

export interface FunnelReport {
  steps: FunnelStep[]
  completion_rate: number
  window: AnalyticsWindow
  definitions: string
}

export interface GrowthCard {
  value: number | Record<string, number>
  previous: number | Record<string, number> | null
  change_percent: number | null
}

export interface GrowthSeriesPoint {
  date: string
  tenants: number
  users: number
  stores: number
  orders: number
  payments_succeeded: number
}

export interface GrowthReport {
  window: AnalyticsWindow
  cards: Record<string, GrowthCard>
  series: GrowthSeriesPoint[]
  subscription_statuses: Record<string, number>
  payment_definitions: Record<string, string>
}

export interface ProductReport {
  window: AnalyticsWindow
  features: Array<{ feature: string; events: number }>
  active_tenants: number
  definition: string
}

export interface AiUsageRow {
  feature: string
  provider: string
  status: string
  requests: number
  tokens: number
}

export interface AiReport {
  window: AnalyticsWindow
  usage: AiUsageRow[]
  definition: string
}

export interface MobileReport {
  window: AnalyticsWindow
  totals: {
    installations: number
    stages: Record<string, number>
    app_events: Record<string, number>
  }
  installations_by_platform: Record<string, number>
  definitions: Record<string, string>
}

export interface AnalyticsProvider {
  name: string
  enabled: boolean
  status: string
  external: boolean
  reporting?: string | null
  metrics_note?: string | null
  last_synced_at?: string | null
  config: Record<string, unknown>
}

export interface AnalyticsControl {
  state: AnalyticsStateSlug
  features: Record<string, boolean>
  require_consent: boolean
  exclude_internal: boolean
  internal_header: string | null
  internal_request_header: string
  reporting_timezone: string
  activated_at: string | null
  suspended_at: string | null
}

export interface AnalyticsStorage {
  categories: Record<string, number>
  total_rows: number
  bytes: number | null
  byte_estimate_note: string
  generated_at: string
}

export interface AnalyticsControlSettings {
  control: AnalyticsControl
  retention_days: Record<string, number>
  storage: AnalyticsStorage
  options: {
    states: string[]
    features: string[]
    provider_names: string[]
    operation_types: string[]
    data_categories: string[]
  }
  providers: AnalyticsProvider[]
  safety: {
    reset_phrase: string
    deletion_scope: string
    preserved: string
  }
}

export interface AnalyticsOperation {
  id: string
  type: AnalyticsOperationType
  status: AnalyticsOperationStatus
  categories: string[]
  from: string | null
  to: string | null
  result: Record<string, unknown> | null
  error: string | null
  requested_at: string | null
  started_at: string | null
  finished_at: string | null
}

export interface AnalyticsArchive {
  id: string
  operation_id: string
  categories: string[]
  record_count: number
  bytes: number
  from: string | null
  to: string | null
  expires_at: string | null
  created_at: string | null
  download_path: string
}

export interface AnalyticsDataOverview {
  control: AnalyticsControl
  retention_days: Record<string, number>
  storage: AnalyticsStorage
  categories: string[]
  operations: AnalyticsOperation[]
  archives: AnalyticsArchive[]
}

export interface AnalyticsOperationRequest {
  idempotency_key: string
  categories?: string[]
  from?: string | null
  to?: string | null
}

export interface AnalyticsResetRequest extends AnalyticsOperationRequest {
  confirmation: string
  confirm: boolean
}

export interface AnalyticsOperationQueued {
  operation: AnalyticsOperation
  idempotent: boolean
}

export interface AnalyticsControlUpdate<T> {
  control: T
}

export interface AnalyticsRetentionUpdate {
  retention_days: Record<string, number>
}

export interface AnalyticsProviderUpdate {
  provider: AnalyticsProvider
}

export interface AnalyticsProviderSyncResult {
  provider: string
  note: string
}

export interface AnalyticsOperationList {
  operations: AnalyticsOperation[]
}

export interface AnalyticsArchiveList {
  archives: AnalyticsArchive[]
}

export interface AnalyticsOperationDetail {
  operation: AnalyticsOperation
}

export interface AnalyticsReportMap {
  overview: OverviewReport
  website: WebsiteReport
  sources: SourcesReport
  campaigns: CampaignsReport
  funnel: FunnelReport
  growth: GrowthReport
  product: ProductReport
  ai: AiReport
  mobile: MobileReport
}

export type AnalyticsReportKind = keyof AnalyticsReportMap
