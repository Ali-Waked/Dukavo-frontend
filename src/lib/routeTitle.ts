import { t } from '@/i18n'
import type { MessageKey } from '@/i18n/en'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { resolveBreadcrumbWith, resolveDocumentTitleWith, resolveRouteTitleWith } from './routeTitleCore'

/** Resolve the localized page title for a route against the active locale. */
export function resolveRouteTitle(route: RouteLocationNormalizedLoaded): string {
  return resolveRouteTitleWith(route, t as (key: MessageKey, params?: Record<string, string | number>) => string)
}

/** Resolve the parent breadcrumb for a detail route, or null on section roots. */
export function resolveBreadcrumb(route: RouteLocationNormalizedLoaded): { label: string; parentPath: string } | null {
  return resolveBreadcrumbWith(route, t as (key: MessageKey, params?: Record<string, string | number>) => string)
}

/** Browser tab title, using the same source as the visible topbar title. */
export function resolveDocumentTitle(route: RouteLocationNormalizedLoaded): string {
  return resolveDocumentTitleWith(route, t as (key: MessageKey, params?: Record<string, string | number>) => string)
}

export function isPlatformRoute(route: RouteLocationNormalizedLoaded): boolean {
  return route.path.startsWith('/platform/') || route.name === 'platform'
}
