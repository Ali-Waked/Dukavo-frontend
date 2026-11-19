import type { LocationQuery, RouteLocationNormalized, RouteLocationRaw } from 'vue-router'
import type { AuthDestination } from '@/lib/authDestination'

/**
 * Route decisions for a workspace switch, kept pure so they can be tested
 * without mounting the router, Pinia or the dashboard shell.
 */

export interface TenantSwitchAccess {
  activeTenantId: number | null
  isPlatformMode: boolean
  can: (permission: string) => boolean
  canFeature: (feature: string) => boolean
  homeDestination: AuthDestination
}

/**
 * View state that is meaningful in any workspace. Entity ids, slugs and tokens
 * are deliberately absent: a product or order from the previous tenant must
 * never be opened in the new one.
 */
const PORTABLE_QUERY_KEYS = new Set(['q', 'tab', 'page', 'sort', 'direction', 'view'])

export function portableQuery(query: LocationQuery): LocationQuery {
  const kept: LocationQuery = {}

  for (const key of PORTABLE_QUERY_KEYS) {
    const value = query[key]
    if (value !== undefined) {
      kept[key] = value
    }
  }

  return kept
}

/** The new workspace's dashboard when it can be opened, else its real home. */
export function tenantFallback(access: TenantSwitchAccess): RouteLocationRaw {
  if (access.activeTenantId !== null && access.can('dashboard.view')) {
    return { name: 'dashboard.index' }
  }

  if (access.isPlatformMode) {
    return { name: 'platform.dashboard' }
  }

  return access.homeDestination
}

/**
 * Decide where a switch should land.
 *
 * - Platform routes are preserved only while the account is still in platform
 *   mode; entering a workspace sends the operator to that workspace's home.
 * - Tenant routes are preserved only when the new context grants both the
 *   permission and any subscription feature the page needs.
 * - Personal/shared pages (profile, settings, support) have no tenant scope and
 *   are left alone.
 */
export function resolveTenantSwitchRoute(
  route: RouteLocationNormalized,
  access: TenantSwitchAccess,
): RouteLocationRaw {
  const query = portableQuery(route.query)

  if (route.meta.requiresPlatform) {
    return access.isPlatformMode ? { path: route.path, query } : tenantFallback(access)
  }

  if (route.meta.permission) {
    const hasRecordParams = Object.keys(route.params).length > 0
    const accessible =
      !hasRecordParams &&
      access.activeTenantId !== null &&
      access.can(route.meta.permission) &&
      (!route.meta.feature || access.canFeature(route.meta.feature))

    return accessible ? { path: route.path, query } : tenantFallback(access)
  }

  // Shared and public pages are not tenant-owned, so there is nothing to
  // revalidate. Query filtering still applies to avoid carrying stale ids.
  return { path: route.path, query }
}
