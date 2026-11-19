import type { MessageKey } from '@/i18n/en'
import type { RouteLocationNormalizedLoaded } from 'vue-router'

type TitleParams = Record<string, string | number | undefined>
type Translate = (key: MessageKey, params?: Record<string, string | number>) => string

export interface RouteTitleMeta {
  titleKey?: MessageKey
  titleKeys?: Record<string, MessageKey>
  titleParam?: string
  breadcrumbKey?: MessageKey
  breadcrumbParam?: string
}

interface TitleCandidate {
  key?: MessageKey
  param?: string
  fallback: string
  required: boolean
}

function firstParam(route: RouteLocationNormalizedLoaded, names: string[]): string | undefined {
  for (const name of names) {
    const value = route.params[name]
    if (typeof value === 'string' && value) return value
  }
  return undefined
}

function paramValue(route: RouteLocationNormalizedLoaded, name?: string): string | undefined {
  if (!name) return undefined
  const fromRoute = route.params[name]
  if (typeof fromRoute === 'string' && fromRoute) return fromRoute
  const meta = route.meta as TitleParams
  const fromMeta = meta[name]
  if (typeof fromMeta === 'string' || typeof fromMeta === 'number') return String(fromMeta)
  return undefined
}

function segmentFallback(value: string | undefined): string {
  if (!value) return ''
  return value
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => (part.length <= 4 ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ')
}

function resolveCandidate(
  route: RouteLocationNormalizedLoaded,
  candidate: TitleCandidate,
  translate: Translate,
): string | undefined {
  const value = paramValue(route, candidate.param)
  if (candidate.key) return translate(candidate.key, value ? { value } : undefined)
  if (value) return candidate.fallback ? `${candidate.fallback}: ${segmentFallback(value)}` : segmentFallback(value)
  return candidate.required ? '' : undefined
}

export function resolveRouteTitleWith(route: RouteLocationNormalizedLoaded, translate: Translate): string {
  const meta = route.meta as RouteTitleMeta
  const id = firstParam(route, ['id', 'slug', 'code'])

  if (meta.titleKeys) {
    for (const [param, key] of Object.entries(meta.titleKeys)) {
      if (paramValue(route, param)) return translate(key)
    }
  }

  const candidates: TitleCandidate[] = [
    { key: meta.titleKey, param: meta.titleParam, fallback: '', required: true },
    { key: meta.breadcrumbKey, param: meta.breadcrumbParam, fallback: '', required: false },
  ]

  for (const candidate of candidates) {
    const resolved = resolveCandidate(route, candidate, translate)
    if (resolved) return resolved
  }

  return id ? segmentFallback(id) || translate('app.name' as MessageKey) : translate('app.name' as MessageKey)
}

export function resolveBreadcrumbWith(
  route: RouteLocationNormalizedLoaded,
  translate: Translate,
): { label: string; parentPath: string } | null {
  const meta = route.meta as RouteTitleMeta
  const parentPath = route.path.replace(/\/?[^/]+\/?$/, '') || '/'
  const label = resolveCandidate(
    route,
    {
      key: meta.breadcrumbKey ?? meta.titleKey,
      param: meta.breadcrumbParam ?? meta.titleParam,
      fallback: '',
      required: true,
    },
    translate,
  )
  if (!label || parentPath === route.path || parentPath === '/') return null
  return { label, parentPath }
}

export function resolveDocumentTitleWith(route: RouteLocationNormalizedLoaded, translate: Translate): string {
  const title = resolveRouteTitleWith(route, translate)
  return title === translate('app.name' as MessageKey) ? title : `${title} | ${translate('app.name' as MessageKey)}`
}
