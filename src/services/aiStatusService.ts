import { api } from '@/lib/axiosClient'
import { registerTenantCacheInvalidator } from '@/lib/tenantContext'
import type { AiAdminSettings, AiPlatformStatus, TenantAiStatus } from '@/types/aiAdmin'

/**
 * The AI runtime status, fetched once and shared.
 *
 * Two failure modes made the old surfaces noisy: every component asked the
 * backend on mount, and each answer was a narrow boolean that could not
 * distinguish "switched off" from "no provider". This module answers the
 * second with the richer status payload and the first with a short-lived cache
 * plus in-flight de-duplication, so a page that renders three status-aware
 * blocks still makes one request.
 *
 * The cache is deliberately short: an operator who flips the master switch
 * expects the dashboard to reflect it on the next navigation, not after a
 * hard refresh.
 */

const PLATFORM_BASE = '/platform/ai/admin'
const TENANT_BASE = '/tenant/ai-settings'
const CACHE_TTL_MS = 15_000

type CacheEntry<T> = { data: T; fetchedAt: number }

let platformCache: CacheEntry<AiPlatformStatus> | null = null
let platformInFlight: Promise<AiPlatformStatus> | null = null

let tenantCache: CacheEntry<TenantAiStatus> | null = null
let tenantInFlight: Promise<TenantAiStatus> | null = null

function isFresh<T>(entry: CacheEntry<T> | null): entry is CacheEntry<T> {
  return entry !== null && Date.now() - entry.fetchedAt < CACHE_TTL_MS
}

/**
 * Drop cached posture, e.g. after a configuration change or a workspace switch.
 * In-flight promises are forgotten too: requests from a discarded context are
 * intentionally left unsettled by the HTTP layer and must not pin future calls.
 */
export function invalidateAiStatus(): void {
  platformCache = null
  tenantCache = null
  platformInFlight = null
  tenantInFlight = null
}

registerTenantCacheInvalidator(invalidateAiStatus)

/** The platform's AI posture, cached for a few seconds. */
export async function fetchPlatformAiStatus(force = false): Promise<AiPlatformStatus> {
  if (!force && isFresh(platformCache)) return platformCache.data
  if (platformInFlight) return platformInFlight

  platformInFlight = api
    .get<AiPlatformStatus>(`${PLATFORM_BASE}/status`)
    .then((status) => {
      platformCache = { data: status, fetchedAt: Date.now() }

      return status
    })
    .finally(() => {
      platformInFlight = null
    })

  return platformInFlight
}

/** The workspace's AI posture, cached with the same short window. */
export async function fetchTenantAiStatus(force = false): Promise<TenantAiStatus> {
  if (!force && isFresh(tenantCache)) return tenantCache.data
  if (tenantInFlight) return tenantInFlight

  tenantInFlight = api
    .get<TenantAiStatus>(`${TENANT_BASE}/status`)
    .then((status) => {
      tenantCache = { data: status, fetchedAt: Date.now() }

      return status
    })
    .finally(() => {
      tenantInFlight = null
    })

  return tenantInFlight
}

export type UpdateAiAdminSettingsPayload = {
  enabled?: boolean
  byok_enabled?: boolean
  fallback_enabled?: boolean
}

/** Write a runtime lever. The response carries the recomputed status. */
export async function updateAiAdminSettings(payload: UpdateAiAdminSettingsPayload): Promise<AiAdminSettings> {
  const settings = await api.patch<AiAdminSettings>(`${PLATFORM_BASE}/settings`, payload)
  platformCache = { data: settings.status, fetchedAt: Date.now() }
  tenantCache = null

  return settings
}

export async function fetchAiAdminSettings(): Promise<AiAdminSettings> {
  return api.get<AiAdminSettings>(`${PLATFORM_BASE}/settings`)
}
