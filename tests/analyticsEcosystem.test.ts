import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'
import { PERMISSIONS, PERMISSION_MODULES } from '../src/constants/permissions.ts'
import {
  ANALYTICS_CONSENT_KEY,
  ANALYTICS_MAX_BATCH,
  ANALYTICS_VISITOR_KEY,
  buildAnalyticsEvent,
  buildDownloadPayload,
  canTrackEventType,
  chunkEvents,
  dedupeEvents,
  isConsentEffective,
  parseUtm,
  publicAnalyticsTracker,
} from '../src/services/analyticsTrackingService.ts'

const source = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8')
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

const navigation = source('../src/constants/navigation.ts')
const router = source('../src/router/index.ts')
const permissions = source('../src/constants/permissions.ts')
const trackerSource = source('../src/services/analyticsTrackingService.ts')
const service = source('../src/services/platformAnalyticsService.ts')
const main = source('../src/main.ts')

const reportPages = [
  { slug: '', name: 'overview', title: 'pageTitle.platformAnalyticsOverview' },
  { slug: 'website', name: 'website', title: 'pageTitle.platformAnalyticsWebsite' },
  { slug: 'sources', name: 'sources', title: 'pageTitle.platformAnalyticsSources' },
  { slug: 'campaigns', name: 'campaigns', title: 'pageTitle.platformAnalyticsCampaigns' },
  { slug: 'funnel', name: 'funnel', title: 'pageTitle.platformAnalyticsFunnel' },
  { slug: 'growth', name: 'growth', title: 'pageTitle.platformAnalyticsGrowth' },
  { slug: 'product', name: 'product', title: 'pageTitle.platformAnalyticsProduct' },
  { slug: 'ai', name: 'ai', title: 'pageTitle.platformAnalyticsAi' },
  { slug: 'mobile', name: 'mobile', title: 'pageTitle.platformAnalyticsMobile' },
] as const

const controlPages = [
  { slug: 'settings', permission: 'analytics.manage', title: 'pageTitle.platformAnalyticsSettings' },
  { slug: 'data', permission: 'analytics.manage', title: 'pageTitle.platformAnalyticsData' },
] as const

function walk(directory: URL): URL[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const child = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directory)
    return entry.isDirectory() ? walk(child) : [child]
  })
}

test('platform analytics routes, navigation, permissions and pages stay mirrored', () => {
  assert.ok(permissions.includes("view: 'analytics.view'"))
  assert.ok(permissions.includes("manage: 'analytics.manage'"))
  assert.equal(PERMISSIONS.analytics.view, 'analytics.view')
  assert.equal(PERMISSIONS.analytics.manage, 'analytics.manage')

  const module = PERMISSION_MODULES.find((entry) => entry.module === 'analytics')
  assert.equal(module?.labelKey, 'permission.module.analytics')
  assert.deepEqual(module?.permissions, ['analytics.view', 'analytics.manage'])

  for (const page of reportPages) {
    const path = `platform/analytics${page.slug ? `/${page.slug}` : ''}`
    const start = router.indexOf(`path: '${path}'`)
    assert.notEqual(start, -1, `${path} route is missing`)
    const block = router.slice(start, start + 420)
    assert.ok(block.includes('requiresPlatform: true'))
    assert.ok(block.includes(`name: 'platform.analytics.${page.name}'`))
    assert.ok(block.includes("permission: 'analytics.view'"))
    assert.ok(block.includes(`titleKey: '${page.title}'`))
    assert.ok(navigation.includes(`to: '/${path}'`))
    assert.ok(source(`../src/pages/platform/analytics/Analytics${page.title.replace('pageTitle.platformAnalytics', '')}Page.vue`))
  }

  for (const page of controlPages) {
    const path = `platform/analytics/${page.slug}`
    const start = router.indexOf(`path: '${path}'`)
    assert.notEqual(start, -1, `${path} route is missing`)
    const block = router.slice(start, start + 420)
    assert.ok(block.includes('requiresPlatform: true'))
    assert.ok(block.includes(`permission: '${page.permission}'`))
    assert.ok(block.includes(`titleKey: '${page.title}'`))
    assert.ok(navigation.includes(`to: '/${path}'`))
  }

  assert.ok(navigation.includes("labelKey: 'nav.marketingAnalytics'"))
  assert.ok(main.includes('mountPublicAnalytics({ apiOrigin, router })'))
})

test('the platform API service targets only the documented analytics endpoints', () => {
  for (const page of reportPages) {
    const path = `platform/analytics/reports/${page.name}`
    assert.ok(service.includes(`'/${path}'`), `${path} report endpoint is missing`)
  }

  for (const path of [
    'platform/analytics/control/settings',
    "platform/analytics/control/state'",
    "platform/analytics/control/features'",
    "platform/analytics/control/tracking'",
    "platform/analytics/control/retention'",
    '/platform/analytics/data',
    '/platform/analytics/data/operations',
    '/platform/analytics/data/archives',
  ]) {
    assert.ok(service.includes(path), `${path} endpoint is missing`)
  }

  assert.ok(service.includes('/platform/analytics/control/providers/${encodeURIComponent(provider)}'))
  assert.ok(service.includes('/platform/analytics/control/providers/${encodeURIComponent(provider)}/sync'))
  assert.ok(service.includes('/platform/analytics/data/${path}'))
  assert.ok(service.includes("'cleanup'"), 'cleanup operation is missing')
  assert.ok(service.includes("'export'"), 'export operation is missing')
  assert.ok(service.includes("'archive'"), 'archive operation is missing')
  assert.ok(service.includes("'reset'"), 'reset operation is missing')

  assert.ok(service.includes("ANALYTICS_RANGES = ['today', '7d', '30d', '90d', 'custom']"))
  assert.ok(service.includes("params.range === 'custom'"))
  assert.ok(service.includes('archive.download_path'))
  assert.ok(service.includes("replace(/^\\/api\\/v1/, '')"))
  assert.ok(service.includes("responseType: 'blob'"))
})

test('the tracker stays public, consent-gated and free of authenticated client state', () => {
  assert.ok(!trackerSource.includes('@/lib/axiosClient'))
  assert.ok(!trackerSource.includes('Authorization:'))
  assert.ok(!trackerSource.includes('X-Tenant:'))
  assert.equal(ANALYTICS_CONSENT_KEY, 'dukavo.analytics.consent')
  assert.equal(ANALYTICS_VISITOR_KEY, 'dukavo.analytics.visitor')
  assert.equal(ANALYTICS_MAX_BATCH, 25)

  assert.equal(isConsentEffective(null, 'accepted'), true)
  assert.equal(isConsentEffective(null, 'unset'), false)
  assert.equal(isConsentEffective({ require_consent: true }, 'unset'), false)
  assert.equal(isConsentEffective({ require_consent: false }, 'unset'), true)
  assert.equal(isConsentEffective({ require_consent: false }, 'declined'), false)

  const enabled = {
    state: 'enabled' as const,
    features: {
      website: true,
      visitor: true,
      campaign: true,
      funnel: true,
      mobile: true,
    },
  }
  assert.equal(canTrackEventType(enabled, 'page_view'), true)
  assert.equal(canTrackEventType(enabled, 'route_change'), true)
  assert.equal(canTrackEventType(enabled, 'engagement'), true)
  assert.equal(canTrackEventType(enabled, 'register_click'), true)
  assert.equal(canTrackEventType(enabled, 'download_click'), true)
  assert.equal(canTrackEventType({ state: 'paused', features: enabled.features }, 'page_view'), false)
  assert.equal(canTrackEventType({ state: 'enabled', features: { funnel: true } }, 'page_view'), false)
  assert.equal(canTrackEventType({ state: 'enabled', features: { mobile: true } }, 'download_click'), true)

  assert.deepEqual(
    parseUtm('?utm_source=Newsletter&utm_medium=email&utm_campaign=Launch&utm_term=shoes&utm_content=hero&foo=bar'),
    { source: 'Newsletter', medium: 'email', campaign: 'Launch', term: 'shoes', content: 'hero' },
  )
  assert.deepEqual(parseUtm('utm_source='), {})

  const first = buildAnalyticsEvent({
    type: 'page_view',
    path: `/${'a'.repeat(3000)}`,
    title: 'T'.repeat(700),
    sessionId: 'session',
    visitorId: 'visitor',
    eventId: 'event-1',
    engagementMs: 999999,
    utm: { source: 'newsletter' },
  })
  const duplicate = buildAnalyticsEvent({
    type: 'page_view',
    path: '/short',
    sessionId: 'session',
    visitorId: 'visitor',
    eventId: 'event-1',
  })
  assert.equal(first.path.length, 2048)
  assert.equal(first.title?.length, 512)
  assert.equal(first.engagement_ms, 600000)
  assert.deepEqual(first.utm, { source: 'newsletter' })
  assert.equal(dedupeEvents([first, duplicate]).length, 1)

  const events = Array.from({ length: 60 }, (_, index) =>
    buildAnalyticsEvent({
      type: 'page_view',
      path: `/page-${index}`,
      sessionId: 'session',
      visitorId: 'visitor',
      eventId: `event-${index}`,
    }),
  )
  assert.deepEqual(chunkEvents(events, 100).map((batch) => batch.length), [25, 25, 10])

  const download = buildDownloadPayload({
    visitorId: 'visitor',
    sessionId: 'session',
    platform: 'ios',
    stage: 'click',
    source: 'footer',
    referrer: 'https://example.test/blog',
    appVersion: '1.2.3',
    appReleaseId: 42,
  })
  assert.equal(download.consent, true)
  assert.equal(download.platform, 'ios')
  assert.equal(download.source, 'footer')
  assert.equal(download.app_release_id, 42)
})

test('the public tracker sends anonymous payloads and honours the server session id', async () => {
  interface Call {
    url: string
    init: RequestInit
  }

  const calls: Call[] = []
  const config = {
    success: true,
    data: {
      state: 'enabled',
      features: { website: true, visitor: true, campaign: true, funnel: true, mobile: true },
      require_consent: false,
      session_cookie: 'dukavo_analytics_session',
      session_inactivity_minutes: 30,
      max_batch_events: 25,
      event_types: ['page_view', 'route_change', 'engagement', 'register_click', 'download_click'],
      providers: [],
      privacy: {},
    },
  }

  const fetchImpl = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = String(input)
    calls.push({ url, init })
    if (url.endsWith('/public/analytics/config')) {
      return new Response(JSON.stringify(config), { status: 200 })
    }
    if (url.endsWith('/public/analytics/events')) {
      return new Response(JSON.stringify({ success: true, data: { session_id: 'server-session' } }), { status: 200 })
    }
    return new Response(JSON.stringify({ success: true, data: {} }), { status: 200 })
  }

  publicAnalyticsTracker.configure('https://example.test/', { fetchImpl })
  publicAnalyticsTracker.setConsent('accepted')
  await publicAnalyticsTracker.loadConfig()

  const visitorId = publicAnalyticsTracker.getVisitorId()
  const clientSession = publicAnalyticsTracker.getSessionId()
  const previousWindow = (globalThis as { window?: unknown }).window
  ;(globalThis as { window?: unknown }).window = {
    location: { search: '?utm_source=newsletter' },
  }
  try {
    publicAnalyticsTracker.start('/?utm_source=newsletter', 'Home')
    publicAnalyticsTracker.flush()
    await settle()
  } finally {
    if (previousWindow === undefined) delete (globalThis as { window?: unknown }).window
    else (globalThis as { window?: unknown }).window = previousWindow
  }

  const configCall = calls.find((call) => call.url.endsWith('/public/analytics/config'))
  assert.ok(configCall)
  assert.equal(configCall.init.method, 'GET')
  assert.equal(configCall.init.credentials, 'omit')
  assert.equal((configCall.init.headers as Record<string, string>)['Content-Type'], 'application/json')

  const eventsCall = calls.find((call) => call.url.endsWith('/public/analytics/events'))
  assert.ok(eventsCall)
  assert.equal(eventsCall.url, 'https://example.test/api/v1/public/analytics/events')
  assert.equal(eventsCall.init.credentials, 'omit')
  assert.equal((eventsCall.init.headers as Record<string, string>)['Content-Type'], 'application/json')
  const eventsBody = JSON.parse(String(eventsCall.init.body))
  assert.deepEqual(Object.keys(eventsBody).sort(), ['consent', 'events', 'visitor_id'])
  assert.equal(eventsBody.consent, true)
  assert.equal(eventsBody.visitor_id, visitorId)
  assert.equal(eventsBody.events[0].type, 'page_view')
  assert.equal(eventsBody.events[0].session_id, clientSession)
  assert.deepEqual(eventsBody.events[0].utm, { source: 'newsletter' })
  assert.equal(publicAnalyticsTracker.getSessionId(), 'server-session')

  const conversionCount = calls.length
  publicAnalyticsTracker.trackRegisterClick('/pricing')
  await settle()
  assert.equal(calls.length, conversionCount + 1)
  const conversionCall = calls.at(-1)!
  assert.equal(conversionCall.url, 'https://example.test/api/v1/public/analytics/conversion')
  assert.equal(conversionCall.init.credentials, 'omit')
  assert.equal((conversionCall.init.headers as Record<string, string>)['Content-Type'], 'application/json')
  assert.equal((conversionCall.init.headers as Record<string, string>)['Authorization'], undefined)
  assert.equal((conversionCall.init.headers as Record<string, string>)['X-Tenant'], undefined)
  const conversion = JSON.parse(String(conversionCall.init.body))
  assert.equal(conversion.step, 'register_click')
  assert.equal(conversion.session_id, 'server-session')
  assert.equal(conversion.visitor_id, visitorId)
  assert.equal(conversion.path, '/pricing')
  assert.ok(conversion.event_id)

  const downloadCount = calls.length
  publicAnalyticsTracker.trackDownloadClick({
    platform: 'android',
    stage: 'click',
    source: 'footer',
    destination: 'direct_apk',
    appVersion: '1.2.3',
    appReleaseId: 42,
  })
  await settle()
  assert.equal(calls.length, downloadCount + 1)
  const downloadCall = calls.at(-1)!
  assert.equal(downloadCall.url, 'https://example.test/api/v1/public/analytics/downloads')
  assert.equal(downloadCall.init.credentials, 'omit')
  const download = JSON.parse(String(downloadCall.init.body))
  assert.equal(download.source, 'footer')
  assert.equal(download.platform, 'android')
  assert.equal(download.stage, 'click')
  assert.equal(download.session_id, 'server-session')
  assert.equal(download.visitor_id, visitorId)

  publicAnalyticsTracker.setConsent('declined')
  const declinedCount = calls.length
  publicAnalyticsTracker.trackRegisterClick('/')
  publicAnalyticsTracker.trackDownloadClick({ platform: 'ios', stage: 'click' })
  await settle()
  assert.equal(calls.length, declinedCount)
})

test('consent UI and CTA wiring layer analytics without replacing business flows', () => {
  const banner = source('../src/components/analytics/AnalyticsConsentBanner.vue')
  assert.ok(banner.includes('const analyticsAllowed = ref(false)'))
  assert.ok(banner.includes('setConsent(\'accepted\')'))
  assert.ok(banner.includes('setConsent(\'declined\')'))
  assert.ok(banner.includes('@click="settingsOpen = true"'))
  assert.ok(banner.includes('dukavo.analytics.consent') === false)

  const layout = source('../src/layouts/MarketingLayout.vue')
  assert.ok(layout.includes('<AnalyticsConsentBanner />'))

  const downloadPage = source('../src/pages/marketing/DownloadPage.vue')
  assert.ok(downloadPage.includes('trackDownloadClick({'))
  assert.ok(downloadPage.includes('trackAppReleaseDownload('))

  const footer = source('../src/components/marketing/MarketingAppDownloads.vue')
  assert.ok(footer.includes("source: 'footer'"))
  assert.ok(footer.includes('@click="trackFooterDownload(android, \'android\')"'))
  assert.ok(footer.includes('@click="trackFooterDownload(ios, \'ios\')"'))

  const registrationCta = source('../src/composables/useRegistrationCta.ts')
  assert.ok(registrationCta.includes('trackRegisterClick(path)'))

  const header = source('../src/components/marketing/PublicHeader.vue')
  assert.ok(header.includes('trackRegistrationCta'))
  assert.ok(header.includes('@click="handleRegisterCta"'))
})

test('every analytics message used by the new surfaces exists in both locales', () => {
  const english = en as Record<string, string>
  const arabic = ar as Record<string, string>
  const englishKeys = Object.keys(english)
  const prefixes = [
    'platform.analytics.',
    'pageTitle.platformAnalytics',
    'nav.analytics',
    'nav.marketingAnalytics',
    'permission.module.analytics',
    'consent.',
  ]
  const newKeys = englishKeys.filter((key) => prefixes.some((prefix) => key.startsWith(prefix)))
  assert.ok(newKeys.length > 300, `expected the analytics catalogue, found ${newKeys.length} keys`)

  for (const key of newKeys) {
    assert.ok(key in arabic, `${key} missing from Arabic`)
    assert.notEqual(arabic[key], '', `${key} is empty in Arabic`)
    assert.notEqual(english[key], '', `${key} is empty in English`)
  }

  const used = new Set<string>()
  const files = [
    ...walk(new URL('../src/pages/platform/analytics/', import.meta.url)),
    ...walk(new URL('../src/components/analytics/', import.meta.url)),
    new URL('../src/layouts/MarketingLayout.vue', import.meta.url),
  ]

  for (const file of files) {
    if (!file.pathname.endsWith('.vue') && !file.pathname.endsWith('.ts')) continue
    const text = readFileSync(file, 'utf8')

    for (const match of text.matchAll(/\bt\('([^']+)'/g)) {
      used.add(match[1]!)
    }

    for (const match of text.matchAll(/\btDynamic\('([^']+)'/g)) {
      const prefix = match[1]!
      const leaves = englishKeys.filter((key) => key.startsWith(`${prefix}.`))
      assert.ok(leaves.length > 0, `No messages found for dynamic prefix ${prefix}`)
      for (const key of leaves) used.add(key)
    }
  }

  assert.ok(used.size > 100)
  for (const key of used) {
    assert.ok(key in english, `${key} used by analytics UI but missing from English`)
    assert.ok(key in arabic, `${key} used by analytics UI but missing from Arabic`)
    assert.notEqual(arabic[key], '', `${key} is empty in Arabic`)
  }
})
