import { computed, ref, shallowRef } from 'vue'
import type { Router } from 'vue-router'
import {
  getStoredConsent,
  publicAnalyticsTracker,
  type BuildDownloadInput,
} from '@/services/analyticsTrackingService'
import type { AnalyticsConsent, PublicAnalyticsConfig } from '@/types/publicAnalytics'

/**
 * Browser entry point for the public tracker.
 *
 * `main.ts` calls `mountPublicAnalytics()` once, after the router is installed,
 * so route tracking does not depend on any page or layout being mounted. The
 * composable below is then used by consent and conversion UI without creating
 * a second tracker.
 */

let mounted = false

const consent = ref<AnalyticsConsent>(getStoredConsent())
const config = shallowRef<PublicAnalyticsConfig | null>(null)

function currentPath(): string {
  if (typeof window === 'undefined') return '/'
  return `${window.location.pathname}${window.location.search}`
}

function syncState(): void {
  consent.value = publicAnalyticsTracker.getConsent()
  config.value = publicAnalyticsTracker.getConfig()
}

export function mountPublicAnalytics(options: { apiOrigin: string; router: Router }): void {
  if (mounted || typeof window === 'undefined') return
  mounted = true

  publicAnalyticsTracker.configure(options.apiOrigin)
  syncState()

  let initialTracked = false
  const trackInitial = () => {
    if (initialTracked) return
    initialTracked = true
    const route = options.router.currentRoute.value
    publicAnalyticsTracker.start(route.fullPath, document.title)
  }

  // The initial navigation has already resolved when isReady() settles; the
  // afterEach hook below may fire before that, so it is ignored until then.
  void options.router.isReady().then(trackInitial)
  options.router.afterEach((to) => {
    if (!initialTracked) return
    publicAnalyticsTracker.observeRoute(to.fullPath, document.title)
  })

  void publicAnalyticsTracker.loadConfig().then(syncState)
}

export function usePublicAnalytics() {
  const requireConsent = computed(() => config.value?.require_consent ?? true)

  function setConsent(next: AnalyticsConsent): void {
    publicAnalyticsTracker.setConsent(next)
    syncState()
  }

  function refreshConfig(): Promise<void> {
    return publicAnalyticsTracker.loadConfig().then(syncState)
  }

  function trackRegisterClick(path: string = currentPath()): void {
    publicAnalyticsTracker.trackRegisterClick(path)
  }

  function trackDownloadClick(
    input: Omit<BuildDownloadInput, 'visitorId' | 'sessionId' | 'occurredAt'>,
  ): void {
    publicAnalyticsTracker.trackDownloadClick(input)
  }

  return {
    consent,
    config,
    requireConsent,
    setConsent,
    refreshConfig,
    trackRegisterClick,
    trackDownloadClick,
  }
}
