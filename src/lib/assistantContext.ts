import type { MessageKey } from '@/i18n'
import type { AssistantContextHint, AssistantScope } from '@/types/assistant'

/**
 * Builds the thin context hint the assistant accepts.
 *
 * This module is deliberately pure: it takes a path and optional route params
 * and returns the same shape the backend validates. It never reads the auth
 * store, the tenant or a permission, because those are not the client's to
 * assert. The server resolves the tenant and store from the conversation and
 * re-checks the actor's module permission before using the hint.
 *
 * Two rules keep the hint honest:
 *
 *  - only modules on the backend's closed list are emitted, so a route the
 *    assistant does not understand simply sends no module;
 *  - a record is only attached when its identifier is the numeric id the API
 *    addresses it by. A product slug or order number is not an id and is never
 *    guessed at.
 */

const MERCHANT_MODULES: Record<string, string> = {
  dashboard: 'dashboard',
  products: 'products',
  bundles: 'products',
  categories: 'categories',
  inventory: 'inventory',
  orders: 'orders',
  customers: 'customers',
  conversations: 'conversations',
  whatsapp: 'conversations',
  recovery: 'recovery',
  automations: 'automations',
  analytics: 'analytics',
  profit: 'analytics',
  settings: 'settings',
  setup: 'settings',
  ai: 'ai',
  translations: 'translations',
  users: 'users',
  team: 'users',
  roles: 'roles',
  stores: 'stores',
  storefront: 'storefront',
  payments: 'payments',
  shipping: 'shipping',
}

const PLATFORM_MODULES: Record<string, string> = {
  platform: 'dashboard',
  tenants: 'tenants',
  users: 'security',
  roles: 'security',
  audit: 'audit',
  ai: 'ai',
  settings: 'settings',
  integrations: 'integrations',
  payments: 'payments',
  notifications: 'notifications',
  'notification-campaigns': 'notifications',
  'email-templates': 'notifications',
  'notification-deliveries': 'notifications',
  'automation-templates': 'ai',
  'help-center': 'help',
  'app-releases': 'releases',
  newsletters: 'marketing',
  'newsletter-subscribers': 'marketing',
  'pricing-plans': 'marketing',
  'faq-entries': 'marketing',
  'content-pages': 'marketing',
  'contact-messages': 'marketing',
}

export interface AssistantRouteLike {
  path: string
  params?: Record<string, string | string[]>
}

/**
 * Reduce a full path or URL to an internal, query-free path.
 *
 * Returns `null` for anything that is not a same-application path, so a
 * malicious `from` value cannot be copied into a stored message.
 */
export function normaliseAssistantPath(value: unknown): string | null {
  if (typeof value !== 'string') return null

  let path = value.trim()
  if (path === '') return null

  // Accept an absolute same-origin URL by discarding the origin. The check has
  // to happen before the leading-slash test, because a URL does not start with
  // one.
  if (/^https?:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname
    } catch {
      return null
    }
  } else if (!path.startsWith('/')) {
    return null
  }

  const queryIndex = path.indexOf('?')
  if (queryIndex >= 0) path = path.slice(0, queryIndex)
  const hashIndex = path.indexOf('#')
  if (hashIndex >= 0) path = path.slice(0, hashIndex)

  return path.startsWith('/') ? path : null
}

/** The first path segment, which is the module a route belongs to. */
function firstSegment(path: string): string {
  return path.replace(/^\/+/, '').split('/')[0] ?? ''
}

/** The closed module slug for a path, or `null` when the route is not mapped. */
export function assistantModuleForPath(scope: AssistantScope, path: string): string | null {
  const normalised = normaliseAssistantPath(path)
  if (normalised === null) return null

  const segment = firstSegment(normalised)
  const table = scope === 'platform' ? PLATFORM_MODULES : MERCHANT_MODULES

  return table[segment] ?? null
}

export interface AssistantRecordHint {
  record_type: 'product' | 'order' | 'customer' | 'tenant'
  record_id: number
}

/**
 * A selected record, only when the route carries the numeric id the API uses.
 *
 * Product detail routes use a slug and order detail routes use an order number,
 * so neither is attached here. The assistant may still see the module and the
 * route; it simply does not claim a record it cannot identify.
 */
export function assistantRecordForPath(
  scope: AssistantScope,
  path: string,
  params: Record<string, string | string[]> = {},
): AssistantRecordHint | null {
  const normalised = normaliseAssistantPath(path)
  if (normalised === null) return null

  const fromParams = (name: string): number | null => {
    const raw = params[name]
    const value = Array.isArray(raw) ? raw[0] : raw
    if (typeof value !== 'string' || !/^\d+$/.test(value)) return null
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
  }

  if (scope === 'merchant') {
    const customer = normalised.match(/^\/customers\/(\d+)\/?$/)
    const id = fromParams('id') ?? (customer ? Number(customer[1]) : null)
    return id ? { record_type: 'customer', record_id: id } : null
  }

  const tenant = normalised.match(/^\/tenants\/(\d+)\/?$/)
  const id = fromParams('id') ?? (tenant ? Number(tenant[1]) : null)
  return id ? { record_type: 'tenant', record_id: id } : null
}

export interface AssistantContextOptions {
  scope: AssistantScope
  path: string
  params?: Record<string, string | string[]>
  locale: 'en' | 'ar'
}

/**
 * The hint for one turn, or `null` when there is nothing honest to say.
 *
 * A route with no known module is still allowed to send its path: the path is
 * useful and harmless. A record is only added when {@link assistantRecordForPath}
 * can prove the id.
 */
export function buildAssistantContextHint(
  options: AssistantContextOptions,
): AssistantContextHint | null {
  const path = normaliseAssistantPath(options.path)
  if (path === null) return null

  const module = assistantModuleForPath(options.scope, path)
  const record = assistantRecordForPath(options.scope, path, options.params ?? {})

  const hint: AssistantContextHint = {
    ...(module ? { module } : {}),
    route: path,
    ...(record ? { record_type: record.record_type, record_id: record.record_id } : {}),
    locale: options.locale,
  }

  return hint
}

/**
 * Whether a route is the assistant itself, in which case it must not become
 * its own context (that would tell the assistant it is on the assistant page).
 */
export function isAssistantPath(path: string): boolean {
  const normalised = normaliseAssistantPath(path)
  return normalised === '/ai/assistant' || normalised === '/platform/assistant'
}

/**
 * The memory scopes this actor may write.
 *
 * This is a UX affordance only. The server enforces the same rules: workspace
 * memory needs `ai.approve`, store memory needs a resolved store, and the
 * platform assistant only ever has private memory.
 */
export function writableMemoryScopes(
  scope: AssistantScope,
  options: { canApprove: boolean; hasStore: boolean },
): Array<'user' | 'store' | 'tenant'> {
  if (scope === 'platform') return ['user']

  const scopes: Array<'user' | 'store' | 'tenant'> = ['user']
  if (options.hasStore) scopes.push('store')
  if (options.canApprove) scopes.push('tenant')
  return scopes
}

/**
 * Map a server reason code to the message that explains it honestly.
 *
 * The server owns the vocabulary. Collapsing every code into "turned off for
 * this workspace" hid the difference between a commercial restriction, a
 * platform control, a missing provider and a usage limit — the exact
 * distinction an operator needs when diagnosing access.
 */
export function assistantUnavailableKey(reason: string | null | undefined): MessageKey {
  switch (reason) {
    case 'plan_excludes_assistant':
    case 'subscription_restricted':
    case 'subscription_unverifiable':
      return 'assistant.status.notEntitled'
    case 'no_provider':
      return 'assistant.status.notConfigured'
    case 'platform_tenant_suspended':
    case 'platform_tenant_restricted':
    case 'platform_master_disabled':
    case 'platform_feature_disabled':
    case 'master_switch_off':
    case 'platform_flag_off':
      return 'assistant.status.platformControlled'
    case 'tenant_required':
    case 'missing_context':
      return 'assistant.status.contextRequired'
    case 'rate_limited':
    case 'usage_limit':
      return 'assistant.status.rateLimited'
    case 'feature_disabled':
    case 'context_flag_off':
    case 'tenant_disabled':
    default:
      return 'assistant.status.disabled'
  }
}
