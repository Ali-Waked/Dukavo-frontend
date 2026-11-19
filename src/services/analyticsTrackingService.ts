import type { ApiSuccess } from '@/types/api'
import type {
  AnalyticsConsent,
  AnalyticsConversionRequest,
  AnalyticsDownloadRequest,
  AnalyticsEventPayload,
  AnalyticsEventsRequest,
  AnalyticsEventType,
  AnalyticsFirstTouch,
  AnalyticsUtm,
  PublicAnalyticsConfig,
} from '@/types/publicAnalytics'

/**
 * Anonymous, consent-gated first-party collector.
 *
 * This module deliberately has no top-level `window`, `document`, `fetch` or
 * axios import. It can be imported by Node tests and by the app bootstrap
 * without touching a browser until `configure()` is called, and it never goes
 * through the authenticated axios client — public collection must not carry a
 * bearer token, a tenant header or any other account context.
 */
export const ANALYTICS_CONSENT_KEY = 'dukavo.analytics.consent'
export const ANALYTICS_VISITOR_KEY = 'dukavo.analytics.visitor'
export const ANALYTICS_FIRST_TOUCH_KEY = 'dukavo.analytics.firstTouch'
export const ANALYTICS_MAX_BATCH = 25

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function localStore(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function sessionStore(): StorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

export function makeAnalyticsId(): string {
  const cryptoObject = globalThis.crypto as Crypto | undefined
  if (cryptoObject?.randomUUID) return cryptoObject.randomUUID()
  if (cryptoObject?.getRandomValues) {
    const bytes = cryptoObject.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6]! & 0x0f) | 0x40
    bytes[8] = (bytes[8]! & 0x3f) | 0x80
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }
  return `an-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

export function getStoredConsent(): AnalyticsConsent {
  const value = localStore()?.getItem(ANALYTICS_CONSENT_KEY)
  return value === 'accepted' || value === 'declined' ? value : 'unset'
}

export function setStoredConsent(value: AnalyticsConsent): void {
  try {
    if (value === 'unset') localStore()?.removeItem(ANALYTICS_CONSENT_KEY)
    else localStore()?.setItem(ANALYTICS_CONSENT_KEY, value)
  } catch {
    // A private-mode storage failure must never break the page.
  }
}

/** A random browser-level identifier; Laravel HMAC-hashes it before storage. */
export function getStoredVisitorId(): string {
  const store = localStore()
  const existing = store?.getItem(ANALYTICS_VISITOR_KEY)
  if (existing && existing.length <= 80) return existing

  const created = makeAnalyticsId()
  try {
    store?.setItem(ANALYTICS_VISITOR_KEY, created)
  } catch {
    // Keep the in-memory value; the next visit may get a new one.
  }
  return created
}

export function getStoredFirstTouch(): AnalyticsFirstTouch | null {
  const raw = sessionStore()?.getItem(ANALYTICS_FIRST_TOUCH_KEY)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as AnalyticsFirstTouch
    return parsed && typeof parsed === 'object' && parsed.utm ? parsed : null
  } catch {
    return null
  }
}

/** First non-empty UTM set for this browser session wins. */
export function rememberFirstTouch(utm: AnalyticsUtm, path: string, capturedAt = new Date().toISOString()): AnalyticsFirstTouch | null {
  if (!Object.values(utm).some((value) => typeof value === 'string' && value.length > 0)) return null

  const existing = getStoredFirstTouch()
  if (existing) return existing

  const firstTouch: AnalyticsFirstTouch = { utm, path, captured_at: capturedAt }
  try {
    sessionStore()?.setItem(ANALYTICS_FIRST_TOUCH_KEY, JSON.stringify(firstTouch))
  } catch {
    // Session storage is optional; in-memory attribution still works.
  }
  return firstTouch
}

/** Parse and clamp UTM parameters; unrelated query keys are ignored. */
export function parseUtm(search: string): AnalyticsUtm {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const utm: AnalyticsUtm = {}

  for (const key of UTM_KEYS) {
    const value = params.get(key)
    if (!value || value.length > 255) continue
    const short = key.slice(4) as keyof AnalyticsUtm
    utm[short] = value
  }

  return utm
}

export function hasUtm(utm: AnalyticsUtm): boolean {
  return Object.values(utm).some((value) => typeof value === 'string' && value.length > 0)
}

/** Consent is binding when configured, and an explicit decline always wins. */
export function isConsentEffective(
  config: Pick<PublicAnalyticsConfig, 'require_consent'> | null,
  consent: AnalyticsConsent,
): boolean {
  if (consent === 'declined') return false
  return config ? !config.require_consent || consent === 'accepted' : consent === 'accepted'
}

/** Mirror Laravel's AnalyticsStateService::canCollect() domain mapping. */
export function canTrackEventType(
  config: Pick<PublicAnalyticsConfig, 'state' | 'features'> | null,
  type: AnalyticsEventType,
): boolean {
  if (!config || config.state !== 'enabled') return false
  const features = config.features ?? {}

  switch (type) {
    case 'page_view':
    case 'route_change':
    case 'engagement':
      return features.website === true && features.visitor === true
    case 'register_click':
      return features.funnel === true
    case 'download_click':
      return features.mobile === true
    default:
      return false
  }
}

export function dedupeEvents(events: AnalyticsEventPayload[]): AnalyticsEventPayload[] {
  const seen = new Set<string>()
  const unique: AnalyticsEventPayload[] = []
  for (const event of events) {
    if (seen.has(event.event_id)) continue
    seen.add(event.event_id)
    unique.push(event)
  }
  return unique
}

export function chunkEvents(events: AnalyticsEventPayload[], maxBatch: number): AnalyticsEventPayload[][] {
  const size = Math.min(ANALYTICS_MAX_BATCH, Math.max(1, Math.floor(maxBatch || ANALYTICS_MAX_BATCH)))
  const batches: AnalyticsEventPayload[][] = []
  for (let index = 0; index < events.length; index += size) {
    batches.push(events.slice(index, index + size))
  }
  return batches
}

export interface BuildEventInput {
  type: AnalyticsEventType
  path: string
  title?: string | null
  referrer?: string | null
  sessionId: string
  visitorId: string
  utm?: AnalyticsUtm
  engagementMs?: number | null
  properties?: AnalyticsEventPayload['properties']
  occurredAt?: string
  eventId?: string
}

export function buildAnalyticsEvent(input: BuildEventInput): AnalyticsEventPayload {
  const event: AnalyticsEventPayload = {
    event_id: input.eventId ?? makeAnalyticsId(),
    type: input.type,
    session_id: input.sessionId,
    visitor_id: input.visitorId,
    occurred_at: input.occurredAt ?? new Date().toISOString(),
    path: input.path.slice(0, 2048),
  }
  if (input.title) event.title = input.title.slice(0, 512)
  if (input.referrer) event.referrer = input.referrer.slice(0, 2048)
  if (typeof input.engagementMs === 'number') {
    event.engagement_ms = Math.min(600000, Math.max(0, Math.round(input.engagementMs)))
  }
  if (input.utm && hasUtm(input.utm)) event.utm = input.utm
  if (input.properties) event.properties = input.properties
  return event
}

export interface BuildConversionInput {
  visitorId: string
  sessionId: string | null
  path: string
  occurredAt?: string
  eventId?: string
}

export function buildRegisterConversion(input: BuildConversionInput): AnalyticsConversionRequest {
  return {
    consent: true,
    step: 'register_click',
    event_id: input.eventId ?? makeAnalyticsId(),
    session_id: input.sessionId,
    visitor_id: input.visitorId,
    occurred_at: input.occurredAt ?? new Date().toISOString(),
    path: input.path.slice(0, 2048),
  }
}

export interface BuildDownloadInput extends Omit<BuildConversionInput, 'path'> {
  platform: 'android' | 'ios'
  stage: 'click' | 'request' | 'completed'
  destination?: string | null
  appVersion?: string | null
  source?: string | null
  referrer?: string | null
  appReleaseId?: number | null
}

export function buildDownloadPayload(input: BuildDownloadInput): AnalyticsDownloadRequest {
  const payload: AnalyticsDownloadRequest = {
    consent: true,
    platform: input.platform,
    stage: input.stage,
    visitor_id: input.visitorId,
    session_id: input.sessionId,
    occurred_at: input.occurredAt ?? new Date().toISOString(),
  }
  if (input.destination) payload.destination = input.destination.slice(0, 40)
  if (input.appVersion) payload.app_version = input.appVersion.slice(0, 40)
  if (input.source) payload.source = input.source.slice(0, 40)
  if (input.referrer) payload.referrer = input.referrer.slice(0, 2048)
  if (input.appReleaseId && input.appReleaseId > 0) payload.app_release_id = input.appReleaseId
  return payload
}

export interface TrackerOptions {
  fetchImpl?: typeof fetch
  now?: () => number
  randomId?: () => string
}

const PUBLIC_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' } as const

class PublicAnalyticsTracker {
  private apiOrigin = ''
  private fetchImpl: typeof fetch | null = null
  private now: () => number = () => Date.now()
  private randomId: () => string = makeAnalyticsId
  private configured = false
  private listening = false
  private config: PublicAnalyticsConfig | null = null
  private consent: AnalyticsConsent = getStoredConsent()
  private visitorId = getStoredVisitorId()
  private sessionId = ''
  private firstTouch: AnalyticsFirstTouch | null = getStoredFirstTouch()
  private queue: AnalyticsEventPayload[] = []
  private configRequest: Promise<void> | null = null
  private lastActivityAt = 0
  private pagePath = '/'
  private pageTitle = ''
  private referrer: string | null = null

  configure(apiOrigin: string, options: TrackerOptions = {}): void {
    this.apiOrigin = apiOrigin.replace(/\/$/, '')
    this.fetchImpl = options.fetchImpl ?? null
    this.now = options.now ?? (() => Date.now())
    this.randomId = options.randomId ?? makeAnalyticsId
    if (!this.sessionId) this.sessionId = this.randomId()
    this.configured = true
    this.attachListeners()
  }

  getConfig(): PublicAnalyticsConfig | null {
    return this.config
  }

  getConsent(): AnalyticsConsent {
    return this.consent
  }

  getSessionId(): string {
    return this.sessionId
  }

  getVisitorId(): string {
    return this.visitorId
  }

  setConsent(next: AnalyticsConsent): void {
    this.consent = next
    setStoredConsent(next)
    if (next !== 'accepted') {
      this.queue = []
      return
    }
    void this.loadConfig().then(() => this.flush())
  }

  /** Fetch the public collector's own state and feature switches. */
  loadConfig(): Promise<void> {
    if (!this.configured) return Promise.resolve()
    if (this.configRequest) return this.configRequest

    const fetcher = this.fetchImpl ?? (typeof fetch === 'function' ? fetch : null)
    if (!fetcher) return Promise.resolve()

    this.configRequest = fetcher(`${this.apiOrigin}/api/v1/public/analytics/config`, {
      method: 'GET',
      headers: PUBLIC_HEADERS,
      credentials: 'omit',
      cache: 'no-store',
    })
      .then((response) => (response.ok ? response.json() : Promise.resolve(null)))
      .then((body: ApiSuccess<PublicAnalyticsConfig> | null) => {
        if (body?.success && body.data) {
          this.config = body.data
          if (this.config.state === 'enabled') void this.flush()
        }
      })
      .catch(() => {
        // Analytics is non-fatal: a failed configuration read leaves the UI alone.
      })
      .finally(() => {
        this.configRequest = null
      })

    return this.configRequest
  }

  /** Initial view, emitted once after the router is ready. */
  start(path: string, title: string): void {
    this.pagePath = path
    this.pageTitle = title
    this.referrer = typeof document === 'undefined' ? null : document.referrer || null
    this.lastActivityAt = this.now()
    this.trackView('page_view', path, title)
    void this.loadConfig()
  }

  /** SPA navigation; the initial navigation is handled by `start()`. */
  observeRoute(path: string, title: string): void {
    if (!this.pagePath) {
      this.start(path, title)
      return
    }
    this.recordEngagement()
    this.pagePath = path
    this.pageTitle = title
    this.lastActivityAt = this.now()
    this.trackView('route_change', path, title)
  }

  trackDownloadClick(input: Omit<BuildDownloadInput, 'visitorId' | 'sessionId' | 'occurredAt'>): void {
    if (!this.canSend('download_click')) return
    const payload = buildDownloadPayload({
      ...input,
      visitorId: this.visitorId,
      sessionId: this.sessionId || null,
      referrer: input.referrer ?? this.referrer,
      occurredAt: new Date(this.now()).toISOString(),
    })
    void this.post('/api/v1/public/analytics/downloads', payload)
  }

  trackRegisterClick(path = this.pagePath): void {
    if (!this.canSend('register_click')) return
    const payload = buildRegisterConversion({
      visitorId: this.visitorId,
      sessionId: this.sessionId || null,
      path,
      occurredAt: new Date(this.now()).toISOString(),
    })
    void this.post('/api/v1/public/analytics/conversion', payload)
  }

  /** Explicit flush (range changes are report-only; this is for queued events). */
  flush(beacon = false): void {
    // A queued initial view is kept until the public config arrives; dropping it
    // here would lose the landing page whenever the config request wins the race.
    if (!this.config) return
    if (!isConsentEffective(this.config, this.consent) || this.config.state !== 'enabled') {
      this.queue = []
      return
    }

    const pending = dedupeEvents(this.queue)
    this.queue = []
    for (const batch of chunkEvents(pending, this.config.max_batch_events)) {
      if (beacon) this.sendBeacon(batch)
      else void this.postEvents(batch)
    }
  }

  private canSend(type: AnalyticsEventType): boolean {
    if (!isConsentEffective(this.config, this.consent)) return false
    if (this.config && !canTrackEventType(this.config, type)) return false
    if (!this.config) void this.loadConfig()
    return true
  }

  private trackView(type: 'page_view' | 'route_change', path: string, title: string): void {
    if (!isConsentEffective(this.config, this.consent)) return
    if (this.config && !canTrackEventType(this.config, type)) return

    const search = typeof window === 'undefined' ? '' : window.location.search
    const currentUtm = parseUtm(search)
    if (hasUtm(currentUtm)) this.firstTouch = rememberFirstTouch(currentUtm, path, new Date(this.now()).toISOString())
    const utm = this.config?.features.campaign === true ? (this.firstTouch?.utm ?? currentUtm) : undefined

    this.enqueue(buildAnalyticsEvent({
      type,
      path,
      title,
      referrer: this.referrer,
      sessionId: this.sessionId,
      visitorId: this.visitorId,
      utm,
      occurredAt: new Date(this.now()).toISOString(),
      eventId: this.randomId(),
    }))
    if (!this.config) void this.loadConfig()
  }

  private recordEngagement(): void {
    if (!this.lastActivityAt || !canTrackEventType(this.config, 'engagement')) return
    const elapsed = this.now() - this.lastActivityAt
    this.lastActivityAt = this.now()
    if (elapsed < 1000) return

    this.enqueue(buildAnalyticsEvent({
      type: 'engagement',
      path: this.pagePath,
      title: this.pageTitle,
      referrer: this.referrer,
      sessionId: this.sessionId,
      visitorId: this.visitorId,
      engagementMs: elapsed,
      occurredAt: new Date(this.now()).toISOString(),
      eventId: this.randomId(),
    }))
  }

  private enqueue(event: AnalyticsEventPayload): void {
    if (dedupeEvents([...this.queue, event]).length === this.queue.length) return
    this.queue.push(event)
    if (!this.config) return
    const max = Math.min(ANALYTICS_MAX_BATCH, Math.max(1, this.config.max_batch_events))
    if (this.queue.length >= max) this.flush()
  }

  private eventsBody(events: AnalyticsEventPayload[]): AnalyticsEventsRequest {
    return { consent: true, visitor_id: this.visitorId, events }
  }

  private async post<T>(path: string, body: unknown): Promise<T | null> {
    if (!this.configured) return null
    const fetcher = this.fetchImpl ?? (typeof fetch === 'function' ? fetch : null)
    if (!fetcher) return null

    try {
      const response = await fetcher(`${this.apiOrigin}${path}`, {
        method: 'POST',
        headers: PUBLIC_HEADERS,
        credentials: 'omit',
        cache: 'no-store',
        keepalive: true,
        body: JSON.stringify(body),
      })
      if (!response.ok) return null
      return (await response.json()) as T
    } catch {
      return null
    }
  }

  private async postEvents(events: AnalyticsEventPayload[]): Promise<void> {
    const response = await this.post<ApiSuccess<{ session_id: string | null }>>(
      '/api/v1/public/analytics/events',
      this.eventsBody(events),
    )
    const sessionId = response?.data?.session_id
    if (typeof sessionId === 'string' && sessionId.length > 0 && sessionId.length <= 80) {
      this.sessionId = sessionId
    }
  }

  private sendBeacon(events: AnalyticsEventPayload[]): void {
    if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
      void this.postEvents(events)
      return
    }
    // Beacon cannot set headers, but it carries only the anonymous JSON body —
    // no Authorization, no X-Tenant, and no application context.
    const blob = new Blob([JSON.stringify(this.eventsBody(events))], { type: 'application/json' })
    if (!navigator.sendBeacon(`${this.apiOrigin}/api/v1/public/analytics/events`, blob)) {
      void this.postEvents(events)
    }
  }

  private attachListeners(): void {
    if (this.listening || typeof window === 'undefined' || typeof document === 'undefined') return
    this.listening = true

    const hide = () => {
      this.recordEngagement()
      this.flush(true)
    }
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') hide()
      else this.lastActivityAt = this.now()
    })
  }
}

export const publicAnalyticsTracker = new PublicAnalyticsTracker()
