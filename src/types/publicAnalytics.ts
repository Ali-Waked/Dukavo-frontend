/**
 * Public, first-party analytics collection contract.
 *
 * These types describe only the anonymous browser collector. Every identifier
 * the browser sends is a random UUID; hashing, session lifecycle and coarse
 * dimensions are decided by Laravel. Nothing here carries a tenant, user or
 * authentication context.
 */

export type AnalyticsConsent = 'accepted' | 'declined' | 'unset'

export type AnalyticsState = 'enabled' | 'paused' | 'disabled'

export type AnalyticsEventType =
  | 'page_view'
  | 'route_change'
  | 'engagement'
  | 'register_click'
  | 'download_click'
  | 'app_open'
  | 'app_first_open'
  | 'app_update'
  | 'feature_used'
  | 'setup_completed'

export type AnalyticsFeature =
  | 'website'
  | 'visitor'
  | 'campaign'
  | 'funnel'
  | 'growth'
  | 'product'
  | 'flutter'
  | 'provider_sync'
  | 'realtime'
  | 'mobile'
  | 'android'
  | 'ios'
  | 'first_launch'

export interface AnalyticsUtm {
  source?: string | null
  medium?: string | null
  campaign?: string | null
  term?: string | null
  content?: string | null
}

export interface AnalyticsPublicProvider {
  name: string
  enabled: boolean
  reporting?: string
  external?: boolean
  metrics_source?: string
  metrics_note?: string
  beacon_token?: string | null
  measurement_id?: string | null
  script_url?: string | null
  website_id?: string | null
}

/** `GET /api/v1/public/analytics/config`. */
export interface PublicAnalyticsConfig {
  state: AnalyticsState
  features: Record<string, boolean>
  require_consent: boolean
  session_cookie: string
  session_inactivity_minutes: number
  max_batch_events: number
  event_types: string[]
  providers: AnalyticsPublicProvider[]
  privacy: Record<string, string>
}

/** One event as it appears in an ingestion batch. */
export interface AnalyticsEventPayload {
  event_id: string
  type: AnalyticsEventType
  session_id: string
  visitor_id: string
  occurred_at: string
  path?: string
  title?: string | null
  referrer?: string | null
  engagement_ms?: number | null
  utm?: AnalyticsUtm
  properties?: Record<string, string | number | boolean | null>
}

/** `POST /api/v1/public/analytics/events`. */
export interface AnalyticsEventsRequest {
  consent: boolean
  visitor_id: string
  events: AnalyticsEventPayload[]
}

export interface AnalyticsEventsResponse {
  accepted: number
  duplicates: number
  rejected: number
  session_id: string | null
  reason?: string
}

/** `POST /api/v1/public/analytics/conversion`. */
export interface AnalyticsConversionRequest {
  consent: boolean
  step: 'register_click'
  event_id: string
  session_id: string | null
  visitor_id: string
  occurred_at: string
  path?: string
}

export interface AnalyticsConversionResponse {
  recorded: boolean
  reason?: string
}

/** `POST /api/v1/public/analytics/downloads`. */
export interface AnalyticsDownloadRequest {
  consent: boolean
  platform: 'android' | 'ios'
  stage: 'click' | 'request' | 'completed'
  destination?: string | null
  app_version?: string | null
  source?: string | null
  referrer?: string | null
  app_release_id?: number | null
  visitor_id: string
  session_id: string | null
  occurred_at: string
}

export interface AnalyticsDownloadResponse {
  recorded: boolean
  stage?: string
  note?: string
  reason?: string
}

export interface AnalyticsFirstTouch {
  utm: AnalyticsUtm
  path: string
  captured_at: string
}
